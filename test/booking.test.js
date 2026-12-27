import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../src/server.js';
import { RESTAURANTS } from '../src/restaurants.js';
import { addDays, FIRST_DAY, LAST_DAY, isDate, todayInZurich, whyNot } from '../public/dates.js';
import { reservedMessage } from '../public/messages.js';

let pg, env;
before(async () => {
  pg = new PGlite();
  env = { db: async (sql, params) => (await pg.query(sql, params)).rows, HOST_NAME: 'Test', FRIENDS_PASSWORD: 'grüezi friends', HOST_PASSWORD: 'host-secret', MANAGE_PASSWORD: 'manage-secret' };
});
after(() => pg.close());

const call = async (path, body, key = env.FRIENDS_PASSWORD, method = body ? 'POST' : 'GET') => {
  const r = await handle(new Request('http://x' + path, { method, headers: { authorization: 'Bearer ' + encodeURIComponent(key) }, body: body && JSON.stringify(body) }), env);
  return { status: r.status, ...(await r.json()) };
};
const openDays = (id) => {
  const r = RESTAURANTS.find((x) => x.id === id), today = todayInZurich(), out = [];
  for (let d = FIRST_DAY; d <= LAST_DAY; d = addDays(d, 1)) if (!whyNot(d, r, { today })) out.push(d);
  return out;
};
const book = (restaurant, date, more) => call('/api/bookings', { restaurant, date, name: 'Ana', contact: 'ana@example.com', message: '', ...more });

test('date rules follow opening days, seasons and closures', () => {
  const get = (id) => RESTAURANTS.find((r) => r.id === id), o = { today: '2026-12-23' };
  assert.equal(whyNot('2027-01-07', get('weisses-roessli'), o), 'closed');
  assert.equal(whyNot('2027-01-08', get('weisses-roessli'), o), '');
  assert.equal(whyNot('2027-02-02', get('woeschi'), o), 'closed'); // Tuesday in winter
  assert.equal(whyNot('2027-04-06', get('woeschi'), o), ''); // Tuesday in spring
  assert.equal(whyNot('2027-07-05', get('woeschi'), o), ''); // Monday in summer
  assert.equal(whyNot('2026-12-30', get('helvetia'), o), 'outside');
  assert.equal(whyNot('2027-01-05', get('helvetia'), { today: '2027-01-03' }), 'soon');
  assert.equal(whyNot('2027-12-01', get('helvetia'), o), 'outside');
  assert.equal(isDate('2027-02-30'), false);
});

test('each password opens its own view, and guessing is slowed down', async () => {
  assert.equal((await call('/api/enter', {})).role, 'friend');
  assert.equal((await call('/api/enter', {}, env.HOST_PASSWORD)).role, 'host');
  assert.equal((await call('/api/state', {}, env.HOST_PASSWORD)).status, 401);
  assert.equal((await call('/api/state', {}, 'nope')).status, 401);
  assert.deepEqual(await call('/api/title', null, 'nope'), { status: 200, host: 'Test' });
  // Only /manage may show the password that is printed below the code in the book.
  assert.ok(!JSON.stringify(await call('/api/state', {})).includes(env.HOST_PASSWORD));
  assert.equal((await call('/api/manage', null, env.MANAGE_PASSWORD)).hostPassword, env.HOST_PASSWORD);
  env.KIDS_NAMES = 'Anna & Ben';
  assert.ok(!JSON.stringify(await call('/api/state', {}, 'nope')).includes('Anna'));
  assert.equal((await call('/api/state', {})).kids, 'Anna & Ben');
  delete env.KIDS_NAMES;
  assert.equal((await call('/api/state', {})).kids, '');
  assert.equal((await call('/api/host', null, env.FRIENDS_PASSWORD)).status, 401);
  assert.equal((await handle(new Request('http://x/api/host', { headers: { authorization: 'Bearer ' } }), { db: env.db })).status, 503);
  assert.equal((await call('/api/enter', {}, env.MANAGE_PASSWORD)).role, 'manager');
  assert.equal((await call('/api/manage', null, env.HOST_PASSWORD)).status, 401);
  assert.equal((await call('/api/manage/delete', { id: 1 }, env.HOST_PASSWORD)).status, 401);
  assert.equal((await call('/api/host', null, env.MANAGE_PASSWORD)).status, 401);
  for (const MANAGE_PASSWORD of [undefined, '', env.HOST_PASSWORD]) { // no password of its own: shut, while the other pages work
    const ask = (path) => handle(new Request('http://x' + path, { headers: { authorization: 'Bearer ' + env.HOST_PASSWORD } }), { ...env, MANAGE_PASSWORD });
    assert.equal((await ask('/api/manage')).status, 503);
    assert.equal((await ask('/api/host')).status, 200);
  }
  await env.db('DELETE FROM wrong_passwords');
  for (let i = 0; i < 20; i++) await call('/api/enter', {}, 'guess' + i);
  assert.equal((await call('/api/enter', {})).status, 429);
  await env.db('DELETE FROM wrong_passwords');
});

test('a booking takes its restaurant and its evening, and frees them again', async () => {
  const day = openDays('zebra').find((d) => openDays('capet').includes(d));
  const first = await book('zebra', day, { message: 'Happy new year!' });
  assert.equal(first.status, 201);
  assert.equal((await book('zebra', openDays('zebra').at(-1))).error, 'restaurant_taken');
  assert.equal((await book('capet', day)).error, 'date_taken');
  const state = await call('/api/state', { tokens: [first.token] });
  assert.equal(state.mine[0].status, 'pending');
  assert.deepEqual(state.restaurants.find((r) => r.id === 'zebra').taken, { date: day, name: 'Ana', status: 'pending' });
  assert.ok(!JSON.stringify({ ...state, mine: [] }).includes('ana@example.com'));
  assert.ok(!JSON.stringify(state).includes('Happy new year!'));
  const seen = await call('/api/host', null, env.HOST_PASSWORD), managed = await call('/api/manage', null, env.MANAGE_PASSWORD);
  assert.equal(seen.bookings[0].message, 'Happy new year!');
  assert.equal(seen.friendsPassword, env.FRIENDS_PASSWORD); // for the invitation
  assert.ok(!JSON.stringify(seen).includes('ana@example.com') && !JSON.stringify(seen).includes(env.MANAGE_PASSWORD));
  assert.equal(managed.bookings[0].contact, 'ana@example.com');
  assert.ok(managed.bookings[0].has_message && !JSON.stringify(managed).includes('Happy new year!'));
  assert.equal((await call('/api/cancel', { token: first.token })).status, 404); // friends cannot cancel
  const { id } = (await call('/api/host', null, env.HOST_PASSWORD)).bookings.find((b) => b.restaurant_id === 'zebra');
  assert.equal((await call('/api/manage/delete', { id }, env.MANAGE_PASSWORD)).status, 200);
  assert.equal((await book('capet', day)).status, 201);
});

test('every restaurant in the book has its own message, others get a general one', () => {
  const texts = RESTAURANTS.map((r) => reservedMessage('Mia', 'Ana', r, 'Mi., 3. Feb. 2027'));
  const jokes = texts.map((x) => x.split('\n\n')[2]), general = reservedMessage('Mia', 'Ana', { id: 'new', name: 'New', address: 'Weg 1' }, 'x').split('\n\n')[2];
  assert.equal(new Set([...jokes, general]).size, RESTAURANTS.length + 1);
  assert.ok(texts.every((x, i) => x.startsWith('Hoi Mia, hoi Ana!') && x.includes(RESTAURANTS[i].name) && x.includes('um XX:XX Uhr')));
});

test('two friends at the same moment: only one gets the restaurant', async () => {
  const days = openDays('ameo').slice(-6);
  const results = await Promise.all(days.map((d) => book('ameo', d)));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.ok(results.every((r) => r.status === 201 || r.error === 'restaurant_taken'));
});

test('bad input is refused', async () => {
  const day = openDays('remy').at(-1);
  assert.equal((await book('remy', day, { name: ' ' })).status, 400);
  assert.equal((await book('nowhere', day)).status, 400);
  assert.equal((await book('remy', '2027-05-02')).error, 'date_unavailable'); // Sunday
});

test('the host confirms, declines, blocks dates, marks used and adds a restaurant', async () => {
  const host = (path, body) => call('/api/manage' + path, body, env.MANAGE_PASSWORD);
  const day = openDays('helvetia').at(-10);
  await book('helvetia', day);
  const id = (await host('')).bookings.find((b) => b.restaurant_id === 'helvetia').id;
  assert.equal((await host('/booking', { id, status: 'confirmed' })).status, 200);
  assert.equal((await host('/booking', { id, status: 'pending' })).status, 200);
  assert.equal((await host('/booking', { id, status: 'pending' })).error, 'already_changed');
  assert.equal((await host('/delete', { id })).status, 200);
  assert.equal((await host('/booking', { id, status: 'confirmed' })).status, 409);
  await host('/block', { first: day, last: day });
  assert.equal((await book('helvetia', day)).error, 'date_taken');
  await host('/unblock', { id: (await host('')).blockedRows[0].id });
  await host('/used', { restaurant: 'helvetia', used: true });
  assert.equal((await book('helvetia', day)).error, 'restaurant_taken');
  assert.equal((await host('/restaurant', { name: 'No 18', address: 'X', days: [2], url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await host('/restaurant', { name: 'No 18', address: 'X', days: [1, 2, 3, 4, 5, 6] })).status, 200);
  const added = (await host('')).restaurants.at(-1);
  assert.equal((await book(added.id, day)).status, 201);
});

test('calendar evenings are closed until the host opens them, and a failed read keeps the last answer', async () => {
  env.CALENDAR_URL = 'https://calendar.invalid';
  const day = openDays('enoteca-riviera').at(-3);
  const offline = async () => { throw new Error('offline'); };
  env.readCalendar = offline;
  assert.equal((await book('enoteca-riviera', day)).error, 'paused');
  env.readCalendar = async () => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;TZID=Europe/Zurich:${day.replaceAll('-', '')}T190000\r\nDTEND;TZID=Europe/Zurich:${day.replaceAll('-', '')}T200000\r\nSUMMARY:Private thing\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  await call('/api/manage/calendar', {}, env.MANAGE_PASSWORD);
  env.readCalendar = offline;
  assert.equal((await call('/api/manage', null, env.MANAGE_PASSWORD)).calendar.error, null); // still fresh, not read again
  await call('/api/manage/calendar', {}, env.MANAGE_PASSWORD);
  assert.equal((await book('enoteca-riviera', day)).error, 'date_taken');
  assert.ok(!JSON.stringify(await call('/api/state', {})).includes('Private thing'));
  const host = await call('/api/manage', null, env.MANAGE_PASSWORD);
  assert.equal(host.calendar.days[0].title, 'Private thing');
  assert.equal(host.calendar.error, 'offline');
  await call('/api/manage/open', { date: day, open: true }, env.MANAGE_PASSWORD);
  assert.equal((await book('enoteca-riviera', day)).status, 201);
  delete env.CALENDAR_URL;
});

test('cancelling removes the booking, and only the host can do it', async () => {
  const rows = () => env.db(`SELECT id FROM bookings WHERE restaurant_id = 'anoah'`);
  const { status, token } = await book('anoah', openDays('anoah').at(-1));
  assert.equal(status, 201);
  const [{ id }] = await rows();
  assert.equal((await call('/api/manage/delete', { id })).status, 401);
  assert.equal((await call('/api/manage/delete', { id }, env.MANAGE_PASSWORD)).status, 200);
  assert.deepEqual(await rows(), []);
  assert.deepEqual((await call('/api/state', { tokens: [token] })).mine, []);
});

test('dinners are listed by date, whatever order they were booked in', async () => {
  for (const [restaurant, month] of [['drei-stuben', '2027-10'], ['zebra', '2027-04'], ['schoenau', '2027-08']]) {
    assert.equal((await book(restaurant, openDays(restaurant).find((d) => d.startsWith(month)))).status, 201);
  }
  const dates = (await call('/api/host', null, env.HOST_PASSWORD)).bookings.map((b) => b.date);
  assert.deepEqual(dates, [...dates].sort());
});
