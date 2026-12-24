import { RESTAURANTS } from './restaurants.js';
import { busyEvenings, fetchCalendar } from './calendar.js';
import { notice, sendToSlack } from './notify.js';
import { FIRST_DAY, LAST_DAY, isDate, todayInZurich, whyNot } from '../public/dates.js';

// One statement, so that two first visitors cannot create the tables at the same moment.
const SCHEMA = `DO $$ BEGIN
  PERFORM pg_advisory_xact_lock(2027);
  CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY, token TEXT NOT NULL UNIQUE, restaurant_id TEXT NOT NULL, date TEXT NOT NULL,
    name TEXT NOT NULL, contact TEXT NOT NULL, guests INTEGER NOT NULL, message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
  -- 'new' once the manager has been told about the booking.
  ALTER TABLE bookings ADD COLUMN IF NOT EXISTS told TEXT;
  -- One voucher per restaurant and one dinner per evening. The database enforces both, so two
  -- friends who press the button at the same moment cannot both get the place.
  CREATE UNIQUE INDEX IF NOT EXISTS one_per_restaurant ON bookings (restaurant_id) WHERE status IN ('pending', 'confirmed');
  CREATE UNIQUE INDEX IF NOT EXISTS one_per_date ON bookings (date) WHERE status IN ('pending', 'confirmed');
  CREATE TABLE IF NOT EXISTS blocked (id SERIAL PRIMARY KEY, first TEXT NOT NULL, last TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS extra_restaurants (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
  CREATE TABLE IF NOT EXISTS used (restaurant_id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS opened (date TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS calendar (id INTEGER PRIMARY KEY CHECK (id = 1), days TEXT, read_at TEXT, tried_at BIGINT NOT NULL, error TEXT);
  CREATE TABLE IF NOT EXISTS wrong_passwords (ip TEXT NOT NULL, at BIGINT NOT NULL);
  -- Supabase also offers tables over its public web API. With row security on and no policies,
  -- that way in stays shut; this server connects as the owner and is not affected.
  ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
  ALTER TABLE blocked ENABLE ROW LEVEL SECURITY;
  ALTER TABLE extra_restaurants ENABLE ROW LEVEL SECURITY;
  ALTER TABLE used ENABLE ROW LEVEL SECURITY;
  ALTER TABLE opened ENABLE ROW LEVEL SECURITY;
  ALTER TABLE calendar ENABLE ROW LEVEL SECURITY;
  ALTER TABLE wrong_passwords ENABLE ROW LEVEL SECURITY;
END $$`;
// `db` is a function (sql, params) that resolves to the rows.
const ready = new WeakMap();
function prepare(db) {
  if (!ready.has(db)) {
    const p = db(SCHEMA);
    p.catch(() => ready.delete(db));
    ready.set(db, p);
  }
  return ready.get(db);
}

class Refusal extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
const refuse = (status, code) => { throw new Refusal(status, code); };
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

async function sameSecret(given, expected) {
  const hash = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = (await Promise.all([hash(given), hash(expected)])).map((x) => new Uint8Array(x));
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
// The managing page stays shut until it has a password of its own.
const manageOn = (env) => Boolean(env.MANAGE_PASSWORD) && ![env.FRIENDS_PASSWORD, env.HOST_PASSWORD].includes(env.MANAGE_PASSWORD);
// Each password opens one page. After 20 wrong tries, an address has to wait 15 minutes.
async function requireRole(request, env, allowed) {
  if (!env.FRIENDS_PASSWORD || !env.HOST_PASSWORD || env.FRIENDS_PASSWORD === env.HOST_PASSWORD) refuse(503, 'not_configured');
  const ip = request.headers.get('x-real-ip') || 'local', since = Date.now() - 15 * 60e3;
  const [{ n }] = await env.db('SELECT COUNT(*)::int AS n FROM wrong_passwords WHERE ip = $1 AND at > $2', [ip, since]);
  if (n >= 20) refuse(429, 'too_many_tries');
  // Headers carry ASCII only, so the page sends the password percent-encoded.
  let given = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  try { given = decodeURIComponent(given); } catch { refuse(401, 'wrong_code'); }
  const [friend, host, manager] = await Promise.all([sameSecret(given, env.FRIENDS_PASSWORD), sameSecret(given, env.HOST_PASSWORD), manageOn(env) && sameSecret(given, env.MANAGE_PASSWORD)]);
  const role = host ? 'host' : friend ? 'friend' : manager ? 'manager' : null;
  if (!role) {
    await env.db('DELETE FROM wrong_passwords WHERE at <= $1', [since]);
    await env.db('INSERT INTO wrong_passwords VALUES ($1, $2)', [ip, Date.now()]);
  }
  if (!role || (allowed && role !== allowed)) refuse(401, 'wrong_code');
  return role;
}

function text(value, max, required) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length > max || (required && !s)) refuse(400, 'invalid');
  return s;
}
const id = (value) => (Number.isInteger(value) && value > 0 && value < 2 ** 31 ? value : refuse(400, 'invalid'));
async function body(request) {
  const data = await request.json().catch(() => null);
  return data && typeof data === 'object' ? data : refuse(400, 'invalid');
}

// Reads the calendar again once the saved answer is 15 minutes old, or a minute after a failed
// read. When a read fails, the last good answer stays in use.
async function currentCalendar(env, force) {
  if (!env.CALENDAR_URL) return null;
  const { db } = env;
  const [saved] = await db('SELECT days, read_at, tried_at, error FROM calendar');
  if (saved && !force && Date.now() - Number(saved.tried_at) < (saved.error ? 60e3 : 15 * 60e3)) return saved;
  try {
    const ics = await (env.readCalendar || fetchCalendar)(env.CALENDAR_URL);
    const days = busyEvenings(ics, { from: FIRST_DAY, to: LAST_DAY, person: env.CALENDAR_PERSON });
    await db(`INSERT INTO calendar VALUES (1, $1, $2, $3, NULL)
      ON CONFLICT (id) DO UPDATE SET days = excluded.days, read_at = excluded.read_at, tried_at = excluded.tried_at, error = NULL`,
    [JSON.stringify(days), new Date().toISOString(), Date.now()]);
  } catch (e) {
    console.error('calendar', e.message);
    await db('INSERT INTO calendar VALUES (1, NULL, NULL, $1, $2) ON CONFLICT (id) DO UPDATE SET tried_at = excluded.tried_at, error = excluded.error',
      [Date.now(), String(e.message).slice(0, 200)]);
  }
  return (await db('SELECT days, read_at, tried_at, error FROM calendar'))[0];
}

// Reports every sign-up not reported yet. A failed message never fails the booking:
// it stays unreported and is tried again with the next one, or by the daily call.
const UNTOLD = `status = 'pending' AND told IS NULL`;
async function tellManager(request, env) {
  if (!env.SLACK_WEBHOOK_URL) return;
  const { db } = env;
  try {
    const waiting = await db(`SELECT id, restaurant_id, date, name, contact, message FROM bookings WHERE ${UNTOLD} ORDER BY id LIMIT 10`);
    if (!waiting.length) return;
    const extra = await db('SELECT id, data FROM extra_restaurants');
    const restaurants = [...RESTAURANTS, ...extra.map((e) => ({ ...JSON.parse(e.data), id: e.id }))];
    const site = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : new URL(request.url).origin;
    await Promise.all(waiting.map(async (b) => {
      // Marked first, so that two requests at the same moment do not report it twice.
      const mine = await db(`UPDATE bookings SET told = 'new' WHERE id = $1 AND ${UNTOLD} RETURNING id`, [b.id]);
      if (!mine.length) return;
      try {
        await (env.notify || sendToSlack)(env, notice(b, restaurants.find((r) => r.id === b.restaurant_id), `${site}/manage`));
      } catch (e) {
        console.error('notify', e.message);
        await db(`UPDATE bookings SET told = NULL WHERE id = $1 AND status = 'pending'`, [b.id]);
      }
    }));
  } catch (e) { console.error('notify', e.message); }
}

async function load(env) {
  const { db } = env;
  const [extra, used, blocked, active, cal, opened] = await Promise.all([
    db('SELECT id, data FROM extra_restaurants ORDER BY created_at'),
    db('SELECT restaurant_id FROM used'),
    db('SELECT id, first, last FROM blocked ORDER BY first'),
    db(`SELECT restaurant_id, date, name, status FROM bookings WHERE status IN ('pending', 'confirmed')`),
    currentCalendar(env),
    db('SELECT date FROM opened'),
  ]);
  const openedDays = new Set(opened.map((o) => o.date));
  const calendarDays = (cal?.days ? JSON.parse(cal.days) : []).map((d) => ({ ...d, opened: openedDays.has(d.date) }));
  const usedIds = new Set(used.map((u) => u.restaurant_id));
  const taken = new Map(active.map((b) => [b.restaurant_id, { date: b.date, name: b.name, status: b.status }]));
  return {
    today: todayInZurich(),
    restaurants: [...RESTAURANTS, ...extra.map((e) => ({ ...JSON.parse(e.data), id: e.id, added: true }))]
      .map((r, i) => ({ ...r, number: i + 1, used: usedIds.has(r.id), taken: taken.get(r.id) || null })),
    busy: active.map((b) => b.date),
    blocked: [...blocked.map((b) => [b.first, b.last]), ...calendarDays.filter((d) => !d.opened).map((d) => [d.date, d.date])],
    // Until the calendar has been read once, no evening is known to be free.
    paused: Boolean(env.CALENDAR_URL && !cal?.days),
    hostOnly: {
      blockedRows: blocked,
      calendar: { connected: Boolean(env.CALENDAR_URL), readAt: cal?.read_at || null, error: cal?.error || null, days: calendarDays },
    },
  };
}

async function guestApi(request, env, path) {
  if (path === '/api/enter' && request.method === 'POST') {
    const { page } = await body(request);
    if (page === 'manage' && !manageOn(env)) refuse(503, 'manage_not_configured');
    return json({ role: await requireRole(request, env) });
  }
  await requireRole(request, env, 'friend');
  const { db } = env;
  if (path === '/api/state' && request.method === 'POST') {
    const { tokens } = await body(request);
    const mine = (Array.isArray(tokens) ? tokens : []).filter((t) => typeof t === 'string').slice(0, 20);
    const { hostOnly, ...state } = await load(env);
    const bookings = mine.length ? await db(
      `SELECT token, restaurant_id, date, status FROM bookings WHERE token = ANY($1::text[]) AND status IN ('pending', 'confirmed') ORDER BY date`, [mine]) : [];
    return json({ ...state, host: env.HOST_NAME || '', kids: env.KIDS_NAMES || '', mine: bookings });
  }
  if (path === '/api/bookings' && request.method === 'POST') {
    const b = await body(request);
    const name = text(b.name, 80, true), contact = text(b.contact, 120, true), message = text(b.message, 1000, false);
    if (!isDate(b.date)) refuse(400, 'invalid');
    const state = await load(env);
    if (state.paused) refuse(503, 'paused');
    const restaurant = state.restaurants.find((r) => r.id === b.restaurant) || refuse(400, 'invalid');
    if (restaurant.used || restaurant.taken) refuse(409, 'restaurant_taken');
    const reason = whyNot(b.date, restaurant, state);
    if (reason) refuse(409, reason === 'busy' ? 'date_taken' : 'date_unavailable');
    const token = crypto.randomUUID();
    try {
      await db('INSERT INTO bookings (token, restaurant_id, date, name, contact, message, guests) VALUES ($1, $2, $3, $4, $5, $6, 1)',
        [token, restaurant.id, b.date, name, contact, message]);
    } catch (e) {
      if (e.code !== '23505') throw e; // unique_violation
      refuse(409, e.constraint === 'one_per_restaurant' ? 'restaurant_taken' : 'date_taken');
    }
    await tellManager(request, env);
    return json({ token }, 201);
  }
  return refuse(404, 'not_found');
}

const LIVE = `status IN ('pending', 'confirmed') ORDER BY date, id`;
// The host sees who comes when, the personal notes and the friends' password to invite more of them, but no contact details or settings.
async function hostApi(request, env) {
  await requireRole(request, env, 'host');
  const { hostOnly, ...state } = await load(env);
  return json({ ...state, host: env.HOST_NAME || '', friendsPassword: env.FRIENDS_PASSWORD, bookings: await env.db(`SELECT id, restaurant_id, date, name, message FROM bookings WHERE ${LIVE}`) });
}

async function manageApi(request, env, path) {
  if (!manageOn(env)) refuse(503, 'manage_not_configured');
  await requireRole(request, env, 'manager');
  const { db } = env;
  if (path === '/api/manage' && request.method === 'GET') {
    const { hostOnly, ...state } = await load(env);
    // The notes are for the host alone, so this page only learns that there is one.
    const bookings = await db(`SELECT id, restaurant_id, date, name, contact, message <> '' AS has_message, status FROM bookings WHERE ${LIVE}`);
    const [{ n: unsent }] = await db(`SELECT COUNT(*)::int AS n FROM bookings WHERE ${UNTOLD}`);
    return json({ ...state, ...hostOnly, bookings, unsent: env.SLACK_WEBHOOK_URL ? unsent : 0, host: env.HOST_NAME || '', friendsPassword: env.FRIENDS_PASSWORD, hostPassword: env.HOST_PASSWORD });
  }
  if (request.method !== 'POST') refuse(404, 'not_found');
  const b = await body(request);
  if (path === '/api/manage/booking') {
    // 'confirmed' means that the table is reserved.
    const from = { confirmed: 'pending', pending: 'confirmed' }[b.status] || refuse(400, 'invalid');
    const changed = await db(`UPDATE bookings SET status = $1, told = 'new' WHERE id = $2 AND status = $3 RETURNING id`, [b.status, id(b.id), from]);
    if (!changed.length) refuse(409, 'already_changed');
  } else if (path === '/api/manage/delete') {
    const gone = await db(`DELETE FROM bookings WHERE id = $1 AND status IN ('pending', 'confirmed') RETURNING id`, [id(b.id)]);
    if (!gone.length) refuse(409, 'already_changed');
  } else if (path === '/api/manage/block') {
    if (!isDate(b.first) || !isDate(b.last) || b.last < b.first) refuse(400, 'invalid');
    await db('INSERT INTO blocked (first, last) VALUES ($1, $2)', [b.first, b.last]);
  } else if (path === '/api/manage/unblock') {
    await db('DELETE FROM blocked WHERE id = $1', [id(b.id)]);
  } else if (path === '/api/manage/calendar') {
    await currentCalendar(env, true);
  } else if (path === '/api/manage/open') {
    if (!isDate(b.date)) refuse(400, 'invalid');
    await db(b.open ? 'INSERT INTO opened VALUES ($1) ON CONFLICT DO NOTHING' : 'DELETE FROM opened WHERE date = $1', [b.date]);
  } else if (path === '/api/manage/used') {
    await db(b.used ? 'INSERT INTO used VALUES ($1) ON CONFLICT DO NOTHING' : 'DELETE FROM used WHERE restaurant_id = $1', [text(b.restaurant, 60, true)]);
  } else if (path === '/api/manage/restaurant') {
    const url = text(b.url, 300, false);
    if (url && !/^https?:\/\/[^\s]+$/.test(url)) refuse(400, 'invalid');
    if (!Array.isArray(b.days) || !b.days.length || !b.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) refuse(400, 'invalid');
    const note = text(b.note, 120, false);
    const data = { name: text(b.name, 80, true), de: note, address: text(b.address, 160, true), phone: text(b.phone, 40, false), url, days: b.days, closed: [] };
    await db('INSERT INTO extra_restaurants (id, data) VALUES ($1, $2)', ['extra-' + crypto.randomUUID(), JSON.stringify(data)]);
  } else refuse(404, 'not_found');
  return json({ ok: true });
}

export async function handle(request, env) {
  const path = new URL(request.url).pathname;
  // The name in the title of the friends' sign-in screen. The only thing told without a password.
  if (path === '/api/title') return json({ host: env.HOST_NAME || '' });
  try {
    if (!env.db) refuse(503, 'not_configured');
    await prepare(env.db);
    if (path === '/api/daily') { // called once a day by Vercel: keeps a free database awake and the calendar fresh, repeats failed notifications
      await currentCalendar(env);
      await tellManager(request, env);
      await env.db(`DELETE FROM bookings WHERE status NOT IN ('pending', 'confirmed')`);
      return json({ ok: true });
    }
    return await (path === '/api/host' ? hostApi : path === '/api/manage' || path.startsWith('/api/manage/') ? manageApi : guestApi)(request, env, path);
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'server' }, 500);
  }
}
