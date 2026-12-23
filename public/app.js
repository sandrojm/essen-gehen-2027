import { drawMap } from './map.js';
import { FIRST_DAY, LAST_DAY, addDays, weekday, whyNot } from './dates.js';

const t = {
  title: (h) => h ? `Essen gehen mit ${h}!` : 'Essen in Zürich', entry: (h) => h ? `Essen mit ${h}` : 'Essen in Zürich',
  hello: 'Such dir ein Restaurant aus, wähle einen Abend, und schon habt ihr ein Date.',
  // Shown once the password is in. `h` and `kids` are already escaped.
  letter: (h, kids) => [
    'Liebe Familie, liebe Freunde',
    `${h} bekommt von mir zu Weihnachten das Kostbarste, was es gibt: Zeit mit ihren Liebsten.&nbsp;🎁 Genauer gesagt: gutes Essen in bester Gesellschaft.`,
    `Warum nicht mit mir? Da haben ${kids || 'unsere Kinder'} ein fettes Veto eingelegt. Aber es müssen ja nicht beide zu Hause leiden. Es reicht, wenn ich leide.&nbsp;😭`,
    `Darum der Plan: Du gehst mit ${h} entspannt essen, und ich hüte die Kinder.&nbsp;🍝 (Deine kannst du auch gleich bei mir abgeben, einfach <button type="button" class="inline" id="kids">hier anmelden</button>.)`,
    'Du bist also ganz unfreiwillig auch Teil des Geschenks (wenn du magst&nbsp;😉).',
    'Es ist supereinfach: Am besten gleich die Agenda zücken, Restaurant und Datum aussuchen, den Rest erledige und übernehme ich.&nbsp;🥂',
    'Danke &amp; Merry X-Mas<br>Sandy',
  ],
  loading: 'Restaurants werden geladen', gate: 'Schön, dass du da bist!&nbsp;💜', gateText: 'Hinter dieser Tür wartet ein Abend mit gutem Essen und bester Gesellschaft.<br>Das Passwort steht in der Nachricht&nbsp;von&nbsp;Sandy.', code: 'Passwort', enter: 'Hereinspaziert!',
  emojis: 'Emoji einfügen', veggie: 'Rein vegetarisch oder vegan', pick: 'Datum wählen', far: 'Der Gasthof Gyrenbad (8) liegt rund 35 km ausserhalb der Stadt. Zoome heraus, um ihn zu sehen.', used: 'Schon besucht', mine: 'Dein Date',
  add: 'In den Kalender',
  close: 'Schliessen', prev: 'Vorheriger Monat', next: 'Nächster Monat', crossed: 'Durchgestrichene Tage gehen nicht: Das Restaurant hat zu, der Abend ist vergeben, oder es ist zu kurzfristig.',
  weekend: 'Am Freitag und Samstag sind die Tische manchmal knapp. Vielleicht braucht es einen zweiten Anlauf.',
  chosen: 'Dein Abend', none: 'Wähle einen Tag im Kalender', name: 'Dein Name', contact: 'Deine Handynummer', message: (h) => h ? `Eine persönliche Nachricht an ${h}` : 'Eine persönliche Nachricht', messageHint: 'Festtagsgrüsse, ein Wunsch, eine Erinnerung', optional: '(freiwillig)', send: 'Sandy, hol den Tisch! 🐕', sending: 'Sandy rennt los 🐕💨',
  sent: 'Super, vielen Dank für deine Buchung!',
  sentText: (h) => `Das fleissige Helferlein Sandy hat schon den Bleistift gespitzt und hängt sich gleich ans Telefon. Sandy kümmert sich um die Reservation und meldet sich bei dir per WhatsApp, ob es geklappt hat. ${h ? `Du und ${h} müsst` : 'Ihr müsst'} nur noch Hunger mitbringen.`,
  signed: 'Sandy, Sekretariat für kulinarische Angelegenheiten',
   site: 'Website',
  errors: { wrong_code: 'Dieses Passwort stimmt nicht. Versuch es nochmals.', too_many_tries: 'Zu viele falsche Versuche. Bitte warte 15 Minuten.', restaurant_taken: 'Dieses Restaurant wurde gerade vergeben. Bitte wähle ein anderes.', date_taken: 'Dieser Abend wurde gerade vergeben. Bitte wähle einen anderen Tag.', date_unavailable: 'Das Restaurant hat an diesem Abend zu. Bitte wähle einen anderen Tag.', invalid: 'Etwas fehlt oder ist zu lang. Bitte prüfe das Formular.', paused: 'Die Anmeldung ist noch nicht offen. Versuch es später nochmals.', not_configured: 'Diese Seite ist noch nicht eingerichtet.', pickDate: 'Wähle zuerst einen Tag im Kalender.', server: 'Das hat nicht geklappt. Versuch es gleich nochmals.' },
};
const EMOJIS = ['❤️', '🥰', '😂', '🎄', '🎉', '✨', '🥂', '🍝'];
const $ = (id) => document.getElementById(id);
// A leaf for restaurants without any meat or fish.
const leaf = (r) => r.veggie ? `<svg class="leaf" viewBox="0 0 24 24" role="img" aria-label="${t.veggie}"><title>${t.veggie}</title><path class="blade" d="M20.5 3.5C10 3.5 4 8 4 14.5c0 3.3 2.4 5.5 5.5 5.5 7 0 11-6 11-16.5Z"/><path class="vein" d="M3 21.5C6 16 10 12 15 9"/></svg>` : '';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: works until the tab closes */ } },
};
let code = store.get('code') || '';
let tokens = []; try { tokens = JSON.parse(store.get('tokens')) || []; } catch { /* start fresh */ }
let name = store.get('host'); // whom the dinners are with; null until known
let state = null, problem = '', current = null;
const fmt = (d, o) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));
const long = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const errorText = (e) => t.errors[e.message] || t.errors.server;

async function api(path, body) {
  const r = await fetch('/api/' + path, { method: 'POST', headers: { authorization: 'Bearer ' + encodeURIComponent(code), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'server');
  return data;
}
async function refresh() {
  try { state = code ? await api('state', { tokens }) : null; problem = ''; } catch (e) {
    problem = e.message;
    if (e.message === 'wrong_code') state = null;
  }
  draw();
}

function draw() {
  const s = t, host = state?.host;
  if (state && host !== name) { name = host; store.set('host', name); }
  document.title = $('title').textContent = s.title(name);
  $('title').style.visibility = name === null ? 'hidden' : ''; // rather than showing one title and then another
  $('intro').hidden = !state;
  $('intro').className = host ? 'letter' : ''; $('intro').innerHTML = host ? s.letter(esc(host), esc(state.kids)).map((p) => `<p>${p}</p>`).join('') : `<p>${s.hello}</p>`;
  $('status').textContent = problem ? s.errors[problem] || s.errors.server : state?.paused ? s.errors.paused : '';
  $('status').className = problem || state?.paused ? 'error' : '';
  $('gate').hidden = Boolean(state) || Boolean(problem && !['wrong_code', 'too_many_tries'].includes(problem));
  $('gateTitle').innerHTML = s.gate; $('gateText').innerHTML = s.gateText; $('codeLabel').textContent = s.code; $('codeButton').textContent = s.enter;
  $('choose').hidden = !state;
  if (!state) return;
  const free = (r) => !r.used && !r.taken;
  // Gone for this visitor: struck through, unless the booking is their own.
  const own = new Map(state.mine.map((b) => [b.restaurant_id, b]));
  const title = (r) => `<h3>${free(r) || own.has(r.id) ? esc(r.name) : `<s>${esc(r.name)}</s>`}${leaf(r)}</h3>`;
  const who = (r) => (own.has(r.id) ? `<span class="name">${s.mine}</span><br>${esc(long(own.get(r.id).date))}<br><button data-ics="${esc(own.get(r.id).token)}">${s.add}</button>` : r.taken ? `<span class="name">${esc(r.taken.name)}</span><br>${esc(fmt(r.taken.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}` : `<span class="note">${s.used}</span>`);
  $('list').innerHTML = state.restaurants.map((r) => `<li><span class="num">${r.number}</span>${title(r)}<p class="note"><span class="kitchen">${esc(r.short || r.de)}</span>${esc(r.address)}</p>${
    free(r) ? `<button data-pick="${esc(r.id)}" aria-label="${esc(`${s.pick}: ${r.name}`)}"${state.paused ? ' disabled' : ''}>${s.pick}</button>` : `<div class="who">${who(r)}</div>`}</li>`).join('');
  $('far').textContent = s.far;
  drawMap($('map'), state.restaurants, (r) => `${title(r)}${esc(r.address)}<br>${free(r) ? (state.paused ? '' : `<button data-pick="${esc(r.id)}">${s.pick}</button>`) : who(r)}`);
}

function open(id) {
  const r = state.restaurants.find((x) => x.id === id);
  let first = '';
  for (let d = state.today; d <= LAST_DAY; d = addDays(d, 1)) if (!whyNot(d, r, state)) { first = d; break; }
  current = { r, date: '', month: (first || (state.today > FIRST_DAY ? state.today : FIRST_DAY)).slice(0, 7) };
  const s = t, url = /^https?:\/\//.test(r.url) ? r.url : '';
  $('dialog').innerHTML = `<div class="dhead"><div><h2 id="dTitle">${esc(r.name)}${leaf(r)}</h2><p>${esc(r.de)}<br>${esc(r.address)}${url ? `<br><a href="${esc(url)}" target="_blank" rel="noopener">${s.site}</a>` : ''}</p></div><button type="button" class="plain" data-close>${s.close}</button></div>
  <div class="dbody"><div><div class="month"><button type="button" id="prev" aria-label="${s.prev}">&larr;</button><h3 id="month" aria-live="polite"></h3><button type="button" id="next" aria-label="${s.next}">&rarr;</button></div><div class="cal" id="cal"></div><p class="note hint">${s.crossed}</p></div>
  <form id="form"><div><b>${s.chosen}</b><p id="chosen" aria-live="polite"></p><p id="weekend" class="note" hidden>${s.weekend}</p></div>
  <div><label for="name">${s.name}</label><input id="name" autocomplete="name" maxlength="80" required></div>
  <div><label for="contact">${s.contact}</label><input id="contact" type="tel" autocomplete="tel" maxlength="120" required></div>
  <div><label for="message">${esc(s.message(state.host))} <span class="note">${s.optional}</span></label><textarea id="message" maxlength="1000" rows="4" placeholder="${s.messageHint}"></textarea><div class="emojis" role="group" aria-label="${s.emojis}">${EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div></div>
  <p id="formError" class="error" role="alert"></p><button id="send">${s.send}</button></form></div>`;
  $('name').value = store.get('name') || ''; $('contact').value = store.get('contact') || '';
  drawMonth();
  $('dialog').showModal();
}

function drawMonth() {
  const { r, month, date } = current, start = month + '-01';
  $('month').textContent = fmt(start, { month: 'long', year: 'numeric' });
  $('prev').disabled = month <= state.today.slice(0, 7) || month <= FIRST_DAY.slice(0, 7);
  $('next').disabled = month >= LAST_DAY.slice(0, 7);
  let html = '';
  for (let i = 0; i < 7; i++) html += `<span>${esc(fmt(addDays('2027-01-04', i), { weekday: 'short' }))}</span>`; // a Monday
  html += '<span></span>'.repeat((weekday(start) + 6) % 7);
  for (let d = start; d.startsWith(month); d = addDays(d, 1)) html += `<button type="button" data-day="${d}" aria-pressed="${d === date}" aria-label="${esc(long(d))}"${whyNot(d, r, state) ? ' disabled' : ''}>${Number(d.slice(8))}</button>`;
  $('cal').innerHTML = html;
  $('chosen').textContent = date ? long(date) : t.none;
  $('weekend').hidden = !date || ![5, 6].includes(weekday(date));
}
function step(n) {
  const [y, m] = current.month.split('-').map(Number);
  current.month = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  drawMonth();
}

async function send() {
  const { r, date } = current, s = t;
  if (!date) { $('formError').textContent = s.errors.pickDate; return; }
  $('send').disabled = true; $('send').textContent = s.sending; $('formError').textContent = '';
  try {
    const { token } = await api('bookings', { restaurant: r.id, date, name: $('name').value, contact: $('contact').value, message: $('message').value });
    tokens.push(token); store.set('tokens', JSON.stringify(tokens)); store.set('name', $('name').value); store.set('contact', $('contact').value);
    $('dialog').innerHTML = `<div class="dhead"><div><h2 id="dTitle">${s.sent}</h2><p>${esc(r.name)}<br>${esc(long(date))}</p></div></div><div class="done"><p>${esc(s.sentText(state.host))}</p><p class="signed">${s.signed}</p><div class="acts"><button type="button" id="addSent">${s.add}</button><button type="button" class="plain" data-close>${s.close}</button></div></div>`;
    $('addSent').onclick = () => calendarFile({ token, restaurant_id: r.id, date });
    await refresh();
  } catch (e) {
    const message = errorText(e);
    await refresh();
    const fresh = state?.restaurants.find((x) => x.id === r.id);
    if (fresh) current.r = fresh;
    if (['date_taken', 'date_unavailable'].includes(e.message)) current.date = '';
    if (state) drawMonth();
    $('formError').textContent = message; $('send').textContent = s.send; $('send').disabled = e.message === 'restaurant_taken';
  }
}

function calendarFile(b) {
  const r = state.restaurants.find((x) => x.id === b.restaurant_id), c = (x) => x.replace(/[\\,;]/g, '\\$&'), day = (d) => d.replaceAll('-', '');
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dinner//EN', 'BEGIN:VEVENT', `UID:${b.token}`, `DTSTAMP:${day(state.today)}T000000Z`, `DTSTART;VALUE=DATE:${day(b.date)}`, `DTEND;VALUE=DATE:${day(addDays(b.date, 1))}`, `SUMMARY:${c(`${t.entry(state.host)}: ${r.name}`)}`, `LOCATION:${c(r.address)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), download: 'dinner.ics' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

$('gateForm').onsubmit = async (e) => {
  e.preventDefault(); code = $('code').value.trim(); $('codeButton').disabled = true;
  try {
    const { role } = await api('enter', {});
    if (role === 'host') { store.set('hostPassword', code); location.href = '/isa'; return; }
    if (role === 'manager') { store.set('managePassword', code); location.href = '/manage'; return; }
    store.set('code', code); await refresh();
  } catch (err) { problem = err.message; draw(); }
  $('codeButton').disabled = false;
};
$('choose').onclick = (e) => {
  const pick = e.target.closest('[data-pick]'), ics = e.target.closest('[data-ics]');
  if (pick) open(pick.dataset.pick);
  if (ics) calendarFile(state.mine.find((b) => b.token === ics.dataset.ics));
};
// The easter egg in the letter.
$('intro').onclick = (e) => { if (e.target.closest('#kids')) $('joke').showModal(); };
$('joke').onclick = (e) => { if (e.target === $('joke') || e.target.closest('button')) $('joke').close(); };
$('dialog').onclick = (e) => {
  if (e.target.closest('[data-close]')) $('dialog').close();
  if (e.target.closest('#prev')) step(-1);
  if (e.target.closest('#next')) step(1);
  const day = e.target.closest('[data-day]');
  if (day) { current.date = day.dataset.day; drawMonth(); $('formError').textContent = ''; $('cal').querySelector('[aria-pressed=true]').focus(); }
};
// Emojis go in at the cursor. The text field keeps the focus, so a phone's keyboard stays as it is.
$('dialog').addEventListener('mousedown', (e) => { if (e.target.closest('[data-emoji]')) e.preventDefault(); });
$('dialog').addEventListener('click', (e) => {
  const emoji = e.target.closest('[data-emoji]')?.dataset.emoji, m = $('message');
  if (emoji && m.value.length + emoji.length <= m.maxLength) m.setRangeText(emoji, m.selectionStart, m.selectionEnd, 'end');
});
$('dialog').addEventListener('submit', (e) => { e.preventDefault(); send(); });

if (code) $('status').textContent = t.loading;
if (!code) fetch('/api/title').then((r) => r.json()).then((d) => { name = d.host || ''; store.set('host', name); }).catch(() => { name ??= ''; }).finally(draw);
draw(); if (code) { $('gate').hidden = true; $('status').textContent = t.loading; refresh(); }
