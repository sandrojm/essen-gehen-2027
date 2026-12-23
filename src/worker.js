import { RESTAURANTS } from './restaurants.js';
import { busyEvenings, fetchCalendar } from './calendar.js';
import { FIRST_DAY, LAST_DAY, isDate, todayInZurich, whyNot } from '../public/dates.js';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, restaurant_id TEXT NOT NULL, date TEXT NOT NULL,
    name TEXT NOT NULL, contact TEXT NOT NULL, guests INTEGER NOT NULL, message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  // One voucher per restaurant and one dinner per evening. The database enforces both, so two
  // friends who press the button at the same moment cannot both get the place.
  `CREATE UNIQUE INDEX IF NOT EXISTS one_per_restaurant ON bookings (restaurant_id) WHERE status IN ('pending', 'confirmed')`,
  `CREATE UNIQUE INDEX IF NOT EXISTS one_per_date ON bookings (date) WHERE status IN ('pending', 'confirmed')`,
  `CREATE TABLE IF NOT EXISTS blocked (id INTEGER PRIMARY KEY, first TEXT NOT NULL, last TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS extra_restaurants (id TEXT PRIMARY KEY, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS used (restaurant_id TEXT PRIMARY KEY)`,
  `CREATE TABLE IF NOT EXISTS calendar (id INTEGER PRIMARY KEY CHECK (id = 1), days TEXT, read_at TEXT, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS opened (date TEXT PRIMARY KEY)`,
  `CREATE TABLE IF NOT EXISTS wrong_passwords (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
];
const ready = new WeakMap();
function prepare(db) {
  if (!ready.has(db)) {
    const p = db.batch(SCHEMA.map((sql) => db.prepare(sql)));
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
const all = async (stmt) => (await stmt.all()).results;

async function sameSecret(given, expected) {
  const hash = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = (await Promise.all([hash(given), hash(expected)])).map((x) => new Uint8Array(x));
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
// Each password opens one view. After 20 wrong tries, an address has to wait 15 minutes.
async function requireRole(request, env, allowed) {
  if (!env.FRIENDS_PASSWORD || !env.HOST_PASSWORD || env.FRIENDS_PASSWORD === env.HOST_PASSWORD) refuse(503, 'not_configured');
  const ip = request.headers.get('cf-connecting-ip') || 'local', since = Date.now() - 15 * 60e3;
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM wrong_passwords WHERE ip = ? AND at > ?').bind(ip, since).first();
  if (n >= 20) refuse(429, 'too_many_tries');
  // Headers carry ASCII only, so the page sends the password percent-encoded.
  let given = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  try { given = decodeURIComponent(given); } catch { refuse(401, 'wrong_code'); }
  const [friend, host] = await Promise.all([sameSecret(given, env.FRIENDS_PASSWORD), sameSecret(given, env.HOST_PASSWORD)]);
  const role = host ? 'host' : friend ? 'friend' : null;
  if (!role) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM wrong_passwords WHERE at <= ?').bind(since),
      env.DB.prepare('INSERT INTO wrong_passwords VALUES (?, ?)').bind(ip, Date.now()),
    ]);
  }
  if (!role || (allowed && role !== allowed)) refuse(401, 'wrong_code');
  return role;
}

function text(value, max, required) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length > max || (required && !s)) refuse(400, 'invalid');
  return s;
}
async function body(request) {
  const data = await request.json().catch(() => null);
  return data && typeof data === 'object' ? data : refuse(400, 'invalid');
}

// Saves the busy evenings. When a read fails, the last good answer stays in use.
async function refreshCalendar(env, read = fetchCalendar) {
  if (!env.CALENDAR_URL) return;
  try {
    const days = busyEvenings(await read(env.CALENDAR_URL), { from: FIRST_DAY, to: LAST_DAY, person: env.CALENDAR_PERSON });
    await env.DB.prepare(`INSERT INTO calendar VALUES (1, ?, ?, NULL)
      ON CONFLICT (id) DO UPDATE SET days = excluded.days, read_at = excluded.read_at, error = NULL`)
      .bind(JSON.stringify(days), new Date().toISOString()).run();
  } catch (e) {
    console.error('calendar', e.message);
    await env.DB.prepare('INSERT INTO calendar VALUES (1, NULL, NULL, ?) ON CONFLICT (id) DO UPDATE SET error = excluded.error')
      .bind(String(e.message).slice(0, 200)).run();
  }
}

async function load(env) {
  const db = env.DB;
  const [extra, used, blocked, active, [cal], opened] = await Promise.all([
    all(db.prepare('SELECT id, data FROM extra_restaurants ORDER BY rowid')),
    all(db.prepare('SELECT restaurant_id FROM used')),
    all(db.prepare('SELECT id, first, last FROM blocked ORDER BY first')),
    all(db.prepare(`SELECT restaurant_id, date FROM bookings WHERE status IN ('pending', 'confirmed')`)),
    all(db.prepare('SELECT days, read_at, error FROM calendar')),
    all(db.prepare('SELECT date FROM opened')),
  ]);
  const openedDays = new Set(opened.map((o) => o.date));
  const calendarDays = (env.CALENDAR_URL && cal?.days ? JSON.parse(cal.days) : []).map((d) => ({ ...d, opened: openedDays.has(d.date) }));
  const usedIds = new Set(used.map((u) => u.restaurant_id));
  const taken = new Map(active.map((b) => [b.restaurant_id, b.date]));
  return {
    today: todayInZurich(),
    restaurants: [...RESTAURANTS, ...extra.map((e) => ({ ...JSON.parse(e.data), id: e.id, added: true }))]
      .map((r) => ({ ...r, used: usedIds.has(r.id), taken: taken.get(r.id) || null })),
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
  if (path === '/api/enter' && request.method === 'POST') return json({ role: await requireRole(request, env) });
  await requireRole(request, env, 'friend');
  const db = env.DB;
  if (path === '/api/state' && request.method === 'POST') {
    const { tokens } = await body(request);
    const mine = (Array.isArray(tokens) ? tokens : []).filter((t) => typeof t === 'string').slice(0, 20);
    const { hostOnly, ...state } = await load(env);
    const bookings = mine.length ? await all(db.prepare(
      `SELECT token, restaurant_id, date, guests, status FROM bookings WHERE token IN (${mine.map(() => '?')}) ORDER BY date`).bind(...mine)) : [];
    return json({ ...state, host: env.HOST_NAME || '', mine: bookings });
  }
  if (path === '/api/bookings' && request.method === 'POST') {
    const b = await body(request);
    const name = text(b.name, 80, true), contact = text(b.contact, 120, true), message = text(b.message, 500, false);
    if (!Number.isInteger(b.guests) || b.guests < 1 || b.guests > 5 || !isDate(b.date)) refuse(400, 'invalid');
    const state = await load(env);
    if (state.paused) refuse(503, 'paused');
    const restaurant = state.restaurants.find((r) => r.id === b.restaurant) || refuse(400, 'invalid');
    if (restaurant.used || restaurant.taken) refuse(409, 'restaurant_taken');
    const reason = whyNot(b.date, restaurant, state);
    if (reason) refuse(409, reason === 'busy' ? 'date_taken' : 'date_unavailable');
    const token = crypto.randomUUID();
    try {
      await db.prepare('INSERT INTO bookings (token, restaurant_id, date, name, contact, guests, message) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(token, restaurant.id, b.date, name, contact, b.guests, message).run();
    } catch (e) {
      if (!/UNIQUE/.test(String(e.message))) throw e;
      refuse(409, /restaurant_id/.test(e.message) ? 'restaurant_taken' : 'date_taken');
    }
    return json({ token }, 201);
  }
  if (path === '/api/cancel' && request.method === 'POST') {
    const { token } = await body(request);
    const r = await db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE token = ? AND status IN ('pending', 'confirmed')`)
      .bind(text(token, 60, true)).run();
    if (!r.meta.changes) refuse(404, 'not_found');
    return json({ ok: true });
  }
  return refuse(404, 'not_found');
}

async function hostApi(request, env, path) {
  await requireRole(request, env, 'host');
  const db = env.DB;
  if (path === '/api/host' && request.method === 'GET') {
    const { hostOnly, ...state } = await load(env);
    const bookings = await all(db.prepare('SELECT id, restaurant_id, date, name, contact, guests, message, status, created_at FROM bookings ORDER BY date, id'));
    return json({ ...state, ...hostOnly, bookings, host: env.HOST_NAME || '', friendsPassword: env.FRIENDS_PASSWORD });
  }
  if (request.method !== 'POST') refuse(404, 'not_found');
  const b = await body(request);
  if (path === '/api/host/booking') {
    // A declined or cancelled booking stays closed: someone else may hold its place by now.
    const from = { confirmed: ['pending'], declined: ['pending', 'confirmed'] }[b.status] || refuse(400, 'invalid');
    const r = await db.prepare(`UPDATE bookings SET status = ? WHERE id = ? AND status IN (${from.map(() => '?')})`)
      .bind(b.status, Number(b.id), ...from).run();
    if (!r.meta.changes) refuse(409, 'already_changed');
  } else if (path === '/api/host/block') {
    if (!isDate(b.first) || !isDate(b.last) || b.last < b.first) refuse(400, 'invalid');
    await db.prepare('INSERT INTO blocked (first, last) VALUES (?, ?)').bind(b.first, b.last).run();
  } else if (path === '/api/host/unblock') {
    await db.prepare('DELETE FROM blocked WHERE id = ?').bind(Number(b.id)).run();
  } else if (path === '/api/host/calendar') {
    await refreshCalendar(env);
  } else if (path === '/api/host/open') {
    if (!isDate(b.date)) refuse(400, 'invalid');
    await db.prepare(b.open ? 'INSERT OR IGNORE INTO opened VALUES (?)' : 'DELETE FROM opened WHERE date = ?').bind(b.date).run();
  } else if (path === '/api/host/used') {
    if (b.used) await db.prepare('INSERT OR IGNORE INTO used VALUES (?)').bind(text(b.restaurant, 60, true)).run();
    else await db.prepare('DELETE FROM used WHERE restaurant_id = ?').bind(text(b.restaurant, 60, true)).run();
  } else if (path === '/api/host/restaurant') {
    const url = text(b.url, 300, false);
    if (url && !/^https?:\/\/[^\s]+$/.test(url)) refuse(400, 'invalid');
    if (!Array.isArray(b.days) || !b.days.length || !b.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) refuse(400, 'invalid');
    const note = text(b.note, 120, false);
    const data = { name: text(b.name, 80, true), en: note, de: note, address: text(b.address, 160, true), phone: text(b.phone, 40, false), url, days: b.days, closed: [] };
    await db.prepare('INSERT INTO extra_restaurants VALUES (?, ?)').bind('extra-' + crypto.randomUUID(), JSON.stringify(data)).run();
  } else refuse(404, 'not_found');
  return json({ ok: true });
}

export { refreshCalendar };
export default {
  async scheduled(_event, env) {
    await prepare(env.DB);
    await refreshCalendar(env);
  },
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      await prepare(env.DB);
      return await (path === '/api/host' || path.startsWith('/api/host/') ? hostApi : guestApi)(request, env, path);
    } catch (e) {
      if (e instanceof Refusal) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
};
