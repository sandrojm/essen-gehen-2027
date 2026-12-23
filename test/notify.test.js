import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../src/server.js';

test('the manager hears of each sign-up and cancellation once, also after a failed message', async () => {
  const pg = new PGlite(), sent = [];
  let down = false;
  const env = {
    db: async (sql, params) => (await pg.query(sql, params)).rows, FRIENDS_PASSWORD: 'f', HOST_PASSWORD: 'h', SLACK_WEBHOOK_URL: 'https://slack.test',
    notify: async (_, text) => { if (down) throw new Error('down'); sent.push(text); },
  };
  const call = async (path, body, key = 'f') => {
    const r = await handle(new Request('https://x' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key }, body: body && JSON.stringify(body) }), env);
    return { status: r.status, ...(await r.json()) };
  };
  const book = (restaurant, date, contact) => call('/api/bookings', { restaurant, date, name: 'Ana <!channel>', contact, message: 'Geheimer Gruss' });

  const a = await book('zebra', '2027-06-10', 'ana@example.com');
  assert.equal(a.status, 201);
  assert.ok(sent[0].startsWith('*Neue Anmeldung: Zebra, Donnerstag, 10. Juni 2027*\nGast: Ana &lt;!channel&gt;, ana@example.com\n'));
  assert.ok(sent[0].includes('https://x/host#verwalten|') && !sent[0].includes('Geheimer Gruss'));

  const link = new URL(sent[0].match(/<(https:\/\/calendar\.google\.com[^|]+)\|In den Kalender>/)[1]);
  assert.equal(link.searchParams.get('text'), 'Essen mit Ana <!channel>, Zebra');
  assert.equal(link.searchParams.get('dates'), '20270610T190000/20270610T220000');
  assert.ok(!link.href.includes('example.com'));

  down = true;
  assert.equal((await book('capet', '2027-06-11', '079 000 00 00')).status, 201);
  assert.equal((await call('/api/host', null, 'h')).unsent, 1);
  down = false;
  await call('/api/daily');
  await call('/api/daily');
  assert.equal(sent.length, 2);

  // The cancelled booking is gone from every page at once, and from the database once reported.
  down = true;
  await call('/api/cancel', { token: a.token });
  assert.deepEqual((await call('/api/state', { tokens: [a.token] })).mine, []);
  assert.equal((await call('/api/host', null, 'h')).bookings.length, 1);
  assert.equal((await env.db('SELECT id FROM bookings')).length, 2);
  down = false;
  await call('/api/daily');
  assert.equal((await env.db('SELECT id FROM bookings')).length, 1);
  assert.match(sent[2], /^\*Abgesagt: Zebra/);
  assert.ok(!sent[2].includes('calendar.google.com'));

  // Cancelled by the manager: no message about their own action.
  const { bookings } = await call('/api/host', null, 'h');
  await call('/api/host/delete', { id: bookings.find((b) => b.restaurant_id === 'capet').id }, 'h');
  await call('/api/daily');
  assert.equal(sent.length, 3);

  // Two requests at the same moment report it once.
  down = true; await book('anoah', '2027-06-12', 'x'); down = false;
  await Promise.all([call('/api/daily'), call('/api/daily'), call('/api/daily')]);
  assert.equal(sent.length, 4);
  await pg.close();
});
