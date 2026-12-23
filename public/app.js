import { drawMap } from './map.js';
import { FIRST_DAY, LAST_DAY, addDays, weekday, whyNot } from './dates.js';

const T = {
  en: {
    other: 'Deutsch', title: (h) => h ? `Dinner with ${h}` : 'Dinner in Zürich',
    intro: (h) => `${h || 'Your host'} has a book of restaurants to eat through. Pick one, pick an evening, and you have a date.`,
    loading: 'Loading the restaurants', gate: 'This page is by invitation', gateText: 'Type the password you were given.', code: 'Password', enter: 'Open',
    choose: 'Choose a restaurant', count: (n) => n === 1 ? 'One restaurant is still free. Each can be visited once.' : `${n} restaurants are still free. Each can be visited once.`,
    pick: 'Pick a date', open: 'not confirmed yet', far: 'Gasthof Gyrenbad (8) is about 35 km out of the city. Zoom out to see it.', seen: 'Everyone with the password sees your name and date.', used: 'Already visited', mine: 'Your dinners',
    pending: 'Waiting for confirmation', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', cancel: 'Cancel dinner', cancelSure: 'Yes, cancel it', add: 'Add to calendar',
    close: 'Close', prev: 'Previous month', next: 'Next month', crossed: 'Crossed-out days are not available: the restaurant is closed, the evening is taken, or it is too soon.',
    weekend: 'Voucher tables can be limited on Fridays and Saturdays, so this evening may need a second try.',
    chosen: 'Your evening', none: 'Choose a day in the calendar', name: 'Your name', contact: 'Phone or email', message: (h) => `A personal note for ${h || 'your host'}`, messageHint: 'A holiday message, a wish, a memory', messageSeen: 'Other friends cannot see this.', optional: '(optional)', send: 'Ask for this dinner', sending: 'Sending',
    sent: 'Your request is in', sentText: (h) => `The restaurant and the evening are held for you. ${h || 'Your host'} still has to confirm and book the table. You can see the answer on this page, in this browser.`,
    tell: 'Tell them you signed up', tellText: (r, d) => `I signed up for dinner at ${r} on ${d}!`, done: 'Done', site: 'Website',
    errors: { wrong_code: 'That password does not match. Please try again.', too_many_tries: 'Too many wrong tries. Please wait 15 minutes.', restaurant_taken: 'Someone just took this restaurant. Please choose another one.', date_taken: 'This evening was just taken. Please choose another day.', date_unavailable: 'The restaurant is not open that evening. Please choose another day.', invalid: 'Something in the form is missing or too long. Please check it.', paused: 'Sign-ups are not open yet. Please try again in a little while.', not_configured: 'This page is not set up yet.', pickDate: 'Choose a day in the calendar first.', server: 'That did not work. Please try again in a moment.' },
  },
  de: {
    other: 'English', title: (h) => h ? `Essen mit ${h}` : 'Essen in Zürich',
    intro: (h) => `${h ? h + ' hat' : 'Wir haben'} ein Buch voller Restaurants. Such dir eines aus, wähle einen Abend, und wir gehen essen.`,
    loading: 'Restaurants werden geladen', gate: 'Diese Seite ist nur für Eingeladene', gateText: 'Gib das Passwort ein, das du bekommen hast.', code: 'Passwort', enter: 'Öffnen',
    choose: 'Wähle ein Restaurant', count: (n) => n === 1 ? 'Ein Restaurant ist noch frei. Jedes geht nur einmal.' : `${n} Restaurants sind noch frei. Jedes geht nur einmal.`,
    pick: 'Datum wählen', open: 'noch nicht bestätigt', far: 'Der Gasthof Gyrenbad (8) liegt rund 35 km ausserhalb der Stadt. Zoome heraus, um ihn zu sehen.', seen: 'Alle mit dem Passwort sehen deinen Namen und das Datum.', used: 'Schon besucht', mine: 'Deine Abendessen',
    pending: 'Wartet auf Bestätigung', confirmed: 'Bestätigt', declined: 'Abgesagt', cancelled: 'Von dir abgesagt', cancel: 'Absagen', cancelSure: 'Ja, absagen', add: 'In den Kalender',
    close: 'Schliessen', prev: 'Vorheriger Monat', next: 'Nächster Monat', crossed: 'Durchgestrichene Tage gehen nicht: Das Restaurant hat zu, der Abend ist vergeben, oder es ist zu kurzfristig.',
    weekend: 'Am Freitag und Samstag sind Gutschein-Tische manchmal begrenzt. Vielleicht braucht es einen zweiten Anlauf.',
    chosen: 'Dein Abend', none: 'Wähle einen Tag im Kalender', name: 'Dein Name', contact: 'Telefon oder E-Mail', message: (h) => h ? `Eine persönliche Nachricht an ${h}` : 'Eine persönliche Nachricht', messageHint: 'Festtagsgrüsse, ein Wunsch, eine Erinnerung', messageSeen: 'Andere Gäste sehen das nicht.', optional: '(freiwillig)', send: 'Abendessen anfragen', sending: 'Wird gesendet',
    sent: 'Deine Anfrage ist da', sentText: (h) => `Restaurant und Abend sind für dich reserviert. ${h || 'Wir'} ${h ? 'muss' : 'müssen'} noch bestätigen und den Tisch buchen. Die Antwort siehst du hier, in diesem Browser.`,
    tell: 'Kurz Bescheid geben', tellText: (r, d) => `Ich habe mich zum Essen eingetragen: ${r}, ${d}!`, done: 'Fertig', site: 'Website',
    errors: { wrong_code: 'Dieses Passwort stimmt nicht. Versuch es nochmals.', too_many_tries: 'Zu viele falsche Versuche. Bitte warte 15 Minuten.', restaurant_taken: 'Dieses Restaurant wurde gerade vergeben. Bitte wähle ein anderes.', date_taken: 'Dieser Abend wurde gerade vergeben. Bitte wähle einen anderen Tag.', date_unavailable: 'Das Restaurant hat an diesem Abend zu. Bitte wähle einen anderen Tag.', invalid: 'Etwas fehlt oder ist zu lang. Bitte prüfe das Formular.', paused: 'Die Anmeldung ist noch nicht offen. Versuch es später nochmals.', not_configured: 'Diese Seite ist noch nicht eingerichtet.', pickDate: 'Wähle zuerst einen Tag im Kalender.', server: 'Das hat nicht geklappt. Versuch es gleich nochmals.' },
  },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: works until the tab closes */ } },
};
let lang = store.get('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let code = store.get('code') || '';
let tokens = []; try { tokens = JSON.parse(store.get('tokens')) || []; } catch { /* start fresh */ }
let state = null, problem = '', current = null;
const t = () => T[lang];
const fmt = (d, o) => new Intl.DateTimeFormat(lang === 'de' ? 'de-CH' : 'en-GB', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));
const long = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const errorText = (e) => t().errors[e.message] || t().errors.server;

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
  const s = t(), host = state?.host;
  document.documentElement.lang = lang;
  document.title = s.title(host);
  $('lang').textContent = s.other; $('lang').lang = lang === 'de' ? 'en' : 'de';
  $('title').textContent = s.title(host); $('intro').textContent = s.intro(host);
  $('status').textContent = problem ? s.errors[problem] || s.errors.server : state?.paused ? s.errors.paused : '';
  $('status').className = problem || state?.paused ? 'error' : '';
  $('gate').hidden = Boolean(state) || Boolean(problem && !['wrong_code', 'too_many_tries'].includes(problem));
  $('gateTitle').textContent = s.gate; $('gateText').textContent = s.gateText; $('codeLabel').textContent = s.code; $('codeButton').textContent = s.enter;
  $('choose').hidden = !state; $('mine').hidden = !state?.mine.length;
  if (!state) return;
  const name = (id) => state.restaurants.find((r) => r.id === id)?.name || '';
  $('mineTitle').textContent = s.mine;
  $('mineList').innerHTML = state.mine.map((b) => {
    const active = b.status === 'pending' || b.status === 'confirmed';
    return `<li><div><strong>${esc(name(b.restaurant_id))}</strong>${esc(long(b.date))}<br><span class="note">${esc(s[b.status])}</span></div>${active ? `<div class="acts"><button class="plain" data-ics="${esc(b.token)}">${s.add}</button><button class="plain" data-cancel="${esc(b.token)}">${s.cancel}</button></div>` : ''}</li>`;
  }).join('');
  const free = (r) => !r.used && !r.taken;
  const who = (r) => (r.taken ? `<b>${esc(r.taken.name)}</b><br>${esc(fmt(r.taken.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}${r.taken.status === 'pending' ? `<br><span class="note">${s.open}</span>` : ''}` : `<span class="note">${s.used}</span>`);
  $('chooseTitle').textContent = s.choose; $('count').textContent = s.count(state.restaurants.filter(free).length);
  $('list').innerHTML = state.restaurants.map((r) => `<li class="row${free(r) ? '' : ' taken'}"><h3><span class="num">${r.number}</span>${esc(r.name)}</h3><p>${esc(r[lang])}<span class="note">${esc(r.address)}</span></p>${
    free(r) ? `<button data-pick="${esc(r.id)}" aria-label="${esc(`${s.pick}: ${r.name}`)}"${state.paused ? ' disabled' : ''}>${s.pick}</button>` : `<div class="who">${who(r)}</div>`}</li>`).join('');
  $('far').textContent = s.far;
  drawMap($('map'), state.restaurants, (r) => `<b>${esc(r.name)}</b><br>${esc(r.address)}<br>${free(r) ? (state.paused ? '' : `<button data-pick="${esc(r.id)}">${s.pick}</button>`) : who(r)}`);
}

function open(id) {
  const r = state.restaurants.find((x) => x.id === id);
  let first = '';
  for (let d = state.today; d <= LAST_DAY; d = addDays(d, 1)) if (!whyNot(d, r, state)) { first = d; break; }
  current = { r, date: '', month: (first || (state.today > FIRST_DAY ? state.today : FIRST_DAY)).slice(0, 7) };
  const s = t(), url = /^https?:\/\//.test(r.url) ? r.url : '';
  $('dialog').innerHTML = `<div class="dhead"><div><h2 id="dTitle">${esc(r.name)}</h2><p>${esc(r[lang])}<br>${esc(r.address)}${url ? `<br><a href="${esc(url)}" target="_blank" rel="noopener">${s.site}</a>` : ''}</p></div><button type="button" data-close>${s.close}</button></div>
  <div class="dbody"><div><div class="month"><button type="button" id="prev" aria-label="${s.prev}">&larr;</button><h3 id="month" aria-live="polite"></h3><button type="button" id="next" aria-label="${s.next}">&rarr;</button></div><div class="cal" id="cal"></div><p class="note hint">${s.crossed}</p></div>
  <form id="form"><div><b>${s.chosen}</b><p id="chosen" aria-live="polite"></p><p id="weekend" class="note" hidden>${s.weekend}</p></div>
  <div><label for="name">${s.name}</label><input id="name" autocomplete="name" maxlength="80" aria-describedby="seen" required><p class="note" id="seen">${s.seen}</p></div>
  <div><label for="contact">${s.contact}</label><input id="contact" maxlength="120" required></div>
  <div><label for="message">${esc(s.message(state.host))} <span class="note">${s.optional}</span></label><textarea id="message" maxlength="1000" rows="4" placeholder="${s.messageHint}" aria-describedby="private"></textarea><p class="note" id="private">${s.messageSeen}</p></div>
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
  $('chosen').textContent = date ? long(date) : t().none;
  $('weekend').hidden = !date || ![5, 6].includes(weekday(date));
}
function step(n) {
  const [y, m] = current.month.split('-').map(Number);
  current.month = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  drawMonth();
}

async function send() {
  const { r, date } = current, s = t();
  if (!date) { $('formError').textContent = s.errors.pickDate; return; }
  $('send').disabled = true; $('send').textContent = s.sending; $('formError').textContent = '';
  try {
    const { token } = await api('bookings', { restaurant: r.id, date, name: $('name').value, contact: $('contact').value, message: $('message').value });
    tokens.push(token); store.set('tokens', JSON.stringify(tokens)); store.set('name', $('name').value); store.set('contact', $('contact').value);
    $('dialog').innerHTML = `<div class="dhead"><div><h2 id="dTitle">${s.sent}</h2><p>${esc(r.name)}<br>${esc(long(date))}</p></div></div><div class="done"><p>${esc(s.sentText(state.host))}</p><div class="acts"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(s.tellText(r.name, long(date)))}">${s.tell} (WhatsApp)</a><button type="button" class="plain" data-close>${s.done}</button></div></div>`;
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
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dinner//EN', 'BEGIN:VEVENT', `UID:${b.token}`, `DTSTAMP:${day(state.today)}T000000Z`, `DTSTART;VALUE=DATE:${day(b.date)}`, `DTEND;VALUE=DATE:${day(addDays(b.date, 1))}`, `SUMMARY:${c(`${t().title(state.host)}: ${r.name}`)}`, `LOCATION:${c(r.address)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), download: 'dinner.ics' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

$('lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; store.set('lang', lang); draw(); };
$('gateForm').onsubmit = async (e) => {
  e.preventDefault(); code = $('code').value.trim(); $('codeButton').disabled = true;
  try {
    const { role } = await api('enter', {});
    if (role === 'host') { store.set('hostPassword', code); location.href = '/host'; return; }
    store.set('code', code); await refresh();
  } catch (err) { problem = err.message; draw(); }
  $('codeButton').disabled = false;
};
$('choose').onclick = (e) => { const b = e.target.closest('[data-pick]'); if (b) open(b.dataset.pick); };
$('mineList').onclick = async (e) => {
  const ics = e.target.closest('[data-ics]'), c = e.target.closest('[data-cancel]');
  if (ics) calendarFile(state.mine.find((b) => b.token === ics.dataset.ics));
  if (!c) return;
  if (!c.dataset.sure) { c.dataset.sure = '1'; c.textContent = t().cancelSure; return; }
  c.disabled = true;
  try { await api('cancel', { token: c.dataset.cancel }); } catch (err) { if (err.message !== 'not_found') { c.disabled = false; c.textContent = errorText(err); return; } }
  refresh();
};
$('dialog').onclick = (e) => {
  if (e.target.closest('[data-close]')) $('dialog').close();
  if (e.target.closest('#prev')) step(-1);
  if (e.target.closest('#next')) step(1);
  const day = e.target.closest('[data-day]');
  if (day) { current.date = day.dataset.day; drawMonth(); $('formError').textContent = ''; $('cal').querySelector('[aria-pressed=true]').focus(); }
};
$('dialog').addEventListener('submit', (e) => { e.preventDefault(); send(); });

if (code) $('status').textContent = t().loading;
draw(); if (code) { $('gate').hidden = true; $('status').textContent = t().loading; refresh(); }
