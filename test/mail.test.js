import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../src/server.js';

test('the manager hears of each sign-up and cancellation once, also after a failed email', async () => {
  const pg = new PGlite(), sent = [];
  let down = false;
  const env = {
    db: async (sql, params) => (await pg.query(sql, params)).rows, FRIENDS_PASSWORD: 'f', HOST_PASSWORD: 'h', RESEND_API_KEY: 'k', NOTIFY_EMAIL: 'me@example.com',
    sendMail: async (_, mail, key) => { if (down) throw new Error('down'); sent.push({ ...mail, key }); },
  };
  const call = async (path, body, key = 'f') => {
    const r = await handle(new Request('https://x' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key }, body: body && JSON.stringify(body) }), env);
    return { status: r.status, ...(await r.json()) };
  };
  const book = (restaurant, date, contact) => call('/api/bookings', { restaurant, date, name: 'Ana', contact, message: 'Geheimer Gruss' });

  const a = await book('zebra', '2027-06-10', 'ana@example.com');
  assert.equal(a.status, 201);
  assert.match(sent[0].subject, /^Neue Anmeldung: Ana, Zebra, Donnerstag, 10\. Juni 2027$/);
  assert.equal(sent[0].reply_to, 'ana@example.com');
  assert.ok(sent[0].text.includes('https://x/host') && !sent[0].text.includes('Geheimer Gruss'));

  down = true;
  assert.equal((await book('capet', '2027-06-11', '079 000 00 00')).status, 201);
  assert.equal((await call('/api/host', null, 'h')).unsent, 1);
  down = false;
  await call('/api/daily');
  await call('/api/daily');
  assert.equal(sent.length, 2);
  assert.equal(sent[1].reply_to, undefined);

  await call('/api/cancel', { token: a.token });
  assert.match(sent[2].subject, /^Abgesagt: Ana, Zebra/);

  // Declined by the manager: no email about their own action.
  const { bookings } = await call('/api/host', null, 'h');
  await call('/api/host/booking', { id: bookings.find((b) => b.restaurant_id === 'capet').id, status: 'declined' }, 'h');
  await call('/api/daily');
  assert.equal(sent.length, 3);
  assert.equal(new Set(sent.map((m) => m.key)).size, 3);
  await pg.close();
});
