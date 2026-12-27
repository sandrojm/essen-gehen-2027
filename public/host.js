import { drawMap } from './map.js';
import { calendarLink, dinnerTitle } from './dates.js';
import { reservedMessage } from './messages.js';

// Serves two pages, each with its own password: isa.html shows the host the dinners, manage.html is where they are managed.
const manage = document.body.dataset.page === 'manage';
if (!manage && location.hash === '#verwalten') location.replace('/manage'); // links in older Slack messages
const t = {
  title: manage ? 'Buchungen verwalten' : 'Essen mit den Liebsten!', copy: 'Einladung kopieren', copied: 'Kopiert', out: 'Abmelden', signups: manage ? 'Buchungen' : 'Deine Dates!', sleeps: (n) => n === 0 ? 'Heute Abend!' : n === 1 ? 'Morgen Abend!' : `Noch ${n} Mal schlafen`, noDates: 'Noch keine Dates. Das ändert sich bestimmt bald!', map: manage ? 'Karte' : 'Restaurants', hello: (h) => [`Liebe ${h}`, 'Zu Weihnachten schenke ich dir etwas Unbezahlbares: Entspannung und Zeit mit deinen Liebsten, während ich alles organisiere und auch noch auf den <span class="whole">Chaos-Trupp</span> aufpasse.', 'Alles Liebi und Merry X-Mas&nbsp;❤️<br>Sandy'], far: 'Der Gasthof Gyrenbad (8) liegt rund 35 km ausserhalb der Stadt. Zoome heraus, um ihn zu sehen.', stillFree: 'Noch frei', wasThere: 'Besucht', calendar: 'Familienkalender', blocked: 'Abende, die du selbst sperrst', from: 'Von', to: 'Bis', block: 'Abende sperren',
  restaurants: 'Restaurants', restaurantsNote: 'Markiere ein Restaurant als besucht, wenn du ohne Anmeldung dort warst.', addTitle: 'Restaurant hinzufügen', address: 'Adresse', kitchen: 'Küche', phone: 'Telefon', openOn: 'Abends geöffnet am', add: 'Hinzufügen',
  invite: manage ? (h, url, pw) => [
    'Liebe Familie, liebe Freunde 🎄',
    `Ich schenke ${h} zu Weihnachten ein Restaurant-Büchlein, und wenn ihr wollt, seid ihr Teil davon: Sucht euch ein Restaurant und einen Abend aus und geht mit ${h} fein essen. Papa Sandy übernimmt die Zeche. 🍝`,
    `Hier könnt ihr ganz einfach Restaurant und Datum buchen:\n${url}\nPasswort: ${pw}`,
    'Danke & Merry X-Mas\nSandy',
  ].join('\n\n') : (h, url, pw) => [
    'Hoi! Sandy schenkt mir Abende im Restaurant und zahlt die Rechnung. Hast du Lust, mit mir essen zu gehen? Such dir hier ein Restaurant und ein Datum aus. 💜',
    `${url}\nPasswort: ${pw}`,
  ].join('\n\n'), inviteTitle: 'Einladung zum Kopieren',
  ask: 'Tisch reservieren', askNote: 'Text für alle Restaurants. Ersetze die Angaben in den eckigen Klammern hier oder nach dem Kopieren.', copyAsk: 'Text kopieren',
  askText: [
    'Guten Tag',
    'Gerne möchte ich einen Tisch für 2 Personen reservieren, am [Datum] um [Uhrzeit], auf den Namen [Name].',
    'Wir kommen mit dem Gutschein aus dem Buch «Essen gehn! Zürich 2026/27». Passt das für Sie an diesem Abend?',
    'Vielen Dank für eine kurze Bestätigung. Wir freuen uns sehr auf den Besuch bei Ihnen!',
    'Freundliche Grüsse\n[Name]',
  ].join('\n\n'),
  group: 'Bild für die WhatsApp-Gruppen', groupText: 'Ein Gruppenbild für alle Chats. WhatsApp zeigt es rund, genau wie hier.',
  qr: 'QR-Code fürs Buch', qrText: 'Der Code öffnet /isa, das Passwort dazu steht darunter. Gedruckt landet er mitten auf der Etikette oben links (HERMA 8882, A4, 90 × 120 mm). Drucke in A4 und mit 100 %, nicht «An Seite anpassen».', qrPassword: (pw) => `Passwort: ${pw} ❤️`, qrAlt: 'QR-Code mit Passwort für /isa', print: 'Drucken', qrImage: 'Als Bild laden',
  gate: manage ? 'Diese Seite ist für die Verwaltung' : 'Diese Seite ist nur für dich', gateText: manage ? 'Gib das Passwort für die Verwaltung ein.' : 'Gib dein Passwort ein.', code: 'Passwort', enter: 'Öffnen',
  pending: 'Tisch noch nicht reserviert', confirmed: 'Tisch reserviert', toDo: (n, open) => `${n === 1 ? 'Eine Buchung' : `${n} Buchungen`}, ${open ? `${open === 1 ? 'ein Tisch ist' : `${open} Tische sind`} noch zu reservieren.` : 'alle Tische sind reserviert.'}`, note: (h) => `Mit persönlicher Nachricht. Der Text steht nur ${h ? `auf der Seite von ${h}` : 'auf der anderen Seite'}.`,
  unsent: (n) => `${n === 1 ? 'Zu einer Anmeldung' : `Zu ${n} Anmeldungen`} ging noch keine Slack-Nachricht raus. Der Versand wird automatisch wiederholt.`,
  clash: 'In deinem Kalender steht jetzt', table: 'Restaurant (Gutschein erwähnen):', confirm: 'Als reserviert markieren', undo: 'Markierung entfernen', whatsapp: 'WhatsApp schreiben', toCalendar: 'In den Kalender',
  copyTell: 'Nachricht kopieren', tellNote: (h) => `Die Nachricht ist für ${h || 'uns'} und den Gast. Ersetze XX:XX durch die reservierte Zeit.`, callOff: 'Absagen', callOffSure: 'Wirklich absagen?', empty: 'Noch keine Buchungen. Sobald jemand bucht, kannst du die Buchung hier als reserviert markieren, dem Gast schreiben oder absagen.',
  noCalendar: 'Es ist noch kein Kalender verbunden. Abende, an denen zu Hause etwas los ist, können deshalb gebucht werden.', unread: (e) => `Der Kalender konnte nicht gelesen werden: ${e}.`, stale: 'Der letzte gute Stand gilt weiter.', paused: 'Anmeldungen bleiben zu, bis er gelesen werden kann.', waiting: 'Der Kalender wurde noch nicht gelesen. Danach öffnen die Anmeldungen.',
  read: (d) => `Zuletzt gelesen: ${d}.`, privacy: 'Freunde sehen nur, dass diese Abende nicht gehen, nie warum.', readNow: 'Kalender jetzt lesen', evenings: (n) => `${n} Abende durch den Kalender gesperrt`, open: 'Trotzdem öffnen', close: 'Wieder sperren',
  none: 'Noch keine.', remove: 'Entfernen', all: (n) => `Alle ${n} Restaurants`, booked: (d) => `Gebucht für ${d}`, visited: 'Als besucht markieren', free: 'Wieder freigeben', until: 'bis',
  errors: { wrong_code: 'Dieses Passwort stimmt nicht. Versuch es nochmals.', other_code: 'Dieses Passwort gehört zu einer anderen Seite.', manage_not_configured: 'Diese Seite braucht noch ein eigenes Passwort. Setze MANAGE_PASSWORD in Vercel, anders als die beiden anderen, und starte ein Redeploy.', too_many_tries: 'Zu viele falsche Versuche. Bitte warte 15 Minuten.', not_configured: 'Diese Seite ist noch nicht eingerichtet.', invalid: 'Im Formular fehlt etwas oder ist ungültig.', already_changed: 'Diese Anmeldung hatte sich schon geändert. Die Liste ist wieder aktuell.', server: 'Das hat nicht geklappt. Versuch es nochmals.' },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stored = (k) => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } };
const KEY = manage ? 'managePassword' : 'hostPassword', PATH = manage ? '/api/manage' : '/api/host';
let password = stored(KEY);
let state;
const fmt = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));

const part = (d, o) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));

// One dinner as a voucher: the date on the stub, then the friend, the restaurant and the personal note.
function ticket(b, r) {
  const nights = Math.round((Date.parse(b.date) - Date.parse(state.today)) / 864e5);
  return `<li class="ticket${nights < 0 ? ' past' : ''}"><div class="stub"><span>${part(b.date, { weekday: 'long' })}</span><b>${Number(b.date.slice(8))}</b><span>${part(b.date, { month: 'long' })}</span></div>
    <div class="body"><div>${nights >= 0 ? `<p class="soon">${t.sleeps(nights)}</p>` : ''}<h3>${esc(b.name)}</h3><p class="place"><b>${esc(r.name)}</b>${r.address ? `<br>${esc(r.address)}` : ''}</p></div>${b.message ? `<p class="wish">${esc(b.message)}</p>` : ''}</div></li>`;
}

// '079 123 45 67' becomes '41791234567'; '' when it is not a phone number.
function whatsappNumber(contact) {
  if (!/^[+\d\s()/.-]+$/.test(contact)) return '';
  const n = contact.replace('(0)', '').replace(/[^+\d]/g, '').replace(/^(\+|00)/, 'x');
  const full = n[0] === 'x' ? n.slice(1) : n[0] === '0' ? `41${n.slice(1)}` : '';
  return /^\d{9,15}$/.test(full) ? full : '';
}

async function api(path = '', body) {
  const r = await fetch(PATH + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + encodeURIComponent(password), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'server');
  return data;
}
// Browsers inside other apps, such as Slack's, can refuse the clipboard. Then the text appears, selected, to copy by hand.
async function copyText(text, box = $('invite')) {
  box.hidden = true;
  try { await navigator.clipboard.writeText(text); return true; } catch { /* try the older way */ }
  box.value = text; box.hidden = false; box.focus(); box.select();
  if (!document.execCommand('copy')) return false;
  box.hidden = true;
  return true;
}
// The code for the book with the password below it, as one picture to print or to save.
async function drawCode(pw) {
  const code = new Image(); code.src = 'qr-isa.png'; await code.decode();
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), size = canvas.width = 1200;
  canvas.height = 1360;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, canvas.height);
  ctx.drawImage(code, 0, 0, size, size);
  const text = t.qrPassword(pw), font = (px) => { ctx.font = `600 ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`; };
  font(88); font(Math.min(88, Math.floor(88 * 1080 / ctx.measureText(text).width)));
  ctx.fillStyle = '#1c1a22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, 1230);
  if (!state) return; // signed out meanwhile
  $('qrCode').alt = t.qrAlt; $('qrCode').src = $('qrLink').href = canvas.toDataURL('image/png');
}
const say = (e) => { $('status').textContent = e ? t.errors[e.message] || t.errors.server : ''; };
function leave() {
  try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* nothing stored */ }
  password = null; state = undefined;
  $('content').hidden = true; $(manage ? 'tools' : 'hello').hidden = true; $('invite').hidden = true; $('invite').value = ''; if (manage) { $('qrCode').removeAttribute('src'); $('qrLink').removeAttribute('href'); } $('gate').hidden = false; $('code').value = '';
}
async function refresh() {
  try { state = await api(); say(); draw(); if (manage) drawCode(state.hostPassword).catch(console.error); return true; } catch (e) {
    if (e.message === 'wrong_code') leave();
    say(e);
    return false;
  }
}
async function act(path, body) {
  let failed = null;
  try { await api(path, body); } catch (e) { failed = e; }
  if (await refresh() && failed) say(failed);
  return !failed;
}

function words() {
  document.title = t.title;
  $('title').textContent = t.title; $('signups').textContent = t.signups;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t[el.dataset.t];
  if (!manage) return;
  const day = new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'short' }), on = new Set([...document.querySelectorAll('[name=day]:checked')].map((x) => x.value));
  $('days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="day" value="${d}"${on.has(String(d)) ? ' checked' : ''}><span>${esc(day.format(Date.UTC(2027, 0, 3 + d)))}</span></label>`).join('');
}

function draw() {
  const s = t;
  $('gate').hidden = true; $('content').hidden = false; $(manage ? 'tools' : 'hello').hidden = false;
  if (!manage) $('hello').innerHTML = s.hello(esc(state.host)).map((p) => `<p>${p}</p>`).join('');
  const find = (id) => state.restaurants.find((r) => r.id === id) || { name: id, phone: '', url: '' };
  const bookings = $('bookings'), map = () => drawMap($('map'), state.restaurants, (r) => `<h3>${esc(r.name)}</h3>${esc(r.address)}<br>${r.taken ? `<span class="name">${esc(r.taken.name)}</span> ${esc(fmt(r.taken.date))}` : r.used ? s.wasThere : s.stillFree}`);
  if (!manage) {
    // What is still to come goes first, in order of date.
    const ahead = state.bookings.filter((b) => b.date >= state.today), past = state.bookings.filter((b) => b.date < state.today);
    bookings.innerHTML = state.bookings.length ? `<ul class="tickets">${[...ahead, ...past].map((b) => ticket(b, find(b.restaurant_id))).join('')}</ul>` : `<p>${s.noDates}</p>`;
    map();
    return;
  }
  const link = (r) => [r.phone && `<a href="tel:${esc(r.phone.replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a>`, /^https?:\/\//.test(r.url) && `<a href="${esc(r.url)}" target="_blank" rel="noopener">Website</a>`].filter(Boolean).join(', ');
  const clash = new Map(state.calendar.days.filter((d) => !d.opened).map((d) => [d.date, d.title]));
  const card = (b) => {
    const r = find(b.restaurant_id), phone = whatsappNumber(b.contact);
    return `<div class="card booking"><div><h3>${esc(r.name)}, ${esc(fmt(b.date))}</h3><p>${esc(b.name)}, ${esc(b.contact)}</p>${b.has_message ? `<p class="note">${esc(s.note(state.host))}</p>` : ''}
    ${clash.has(b.date) && clash.get(b.date) !== dinnerTitle(b.name, r.name) ? `<p class="error">${s.clash}: ${esc(clash.get(b.date))}</p>` : ''}<p class="state ${esc(b.status)}">${esc(s[b.status])}</p><p class="note">${s.table} ${link(r)}</p>${b.status === 'pending' ? '' : `<p class="note">${esc(s.tellNote(state.host))}</p>`}</div>
    <div class="acts">${b.status === 'pending' ? `<button data-booking="${b.id}" data-status="confirmed">${s.confirm}</button>` : `${phone ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(reservedMessage(state.host, b.name, r, fmt(b.date)))}">${s.whatsapp}</a>` : ''}<button${phone ? ' class="plain"' : ''} data-tell="${b.id}">${s.copyTell}</button><button class="plain" data-booking="${b.id}" data-status="pending">${s.undo}</button>`}<a class="btn plain" target="_blank" rel="noopener" href="${esc(calendarLink(b, r))}">${s.toCalendar}</a><button class="plain" data-remove="${b.id}">${s.callOff}</button></div><textarea rows="12" aria-label="${s.copyTell}" readonly hidden></textarea></div>`;
  };
  bookings.innerHTML = (state.unsent ? `<p class="alert">${esc(s.unsent(state.unsent))}</p>` : '') + (state.bookings.length ? `<p>${s.toDo(state.bookings.length, state.bookings.filter((b) => b.status === 'pending').length)}</p>` : '') + (state.bookings.map(card).join('') || `<p>${s.empty}</p>`);
  map();
  const c = state.calendar, ahead = c.days.filter((d) => d.date >= state.today);
  const trouble = c.error ? `${s.unread(c.error)} ${c.readAt ? s.stale : s.paused}` : c.readAt ? '' : s.waiting;
  $('calendar').innerHTML = !c.connected ? `<p class="alert">${s.noCalendar}</p>`
    : `${trouble ? `<p class="alert">${esc(trouble)}</p>` : ''}<p>${c.readAt ? esc(s.read(new Date(c.readAt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }))) : ''} ${s.privacy}</p><p style="margin-top:12px"><button class="plain" data-read>${s.readNow}</button></p>
    <details><summary>${s.evenings(ahead.filter((d) => !d.opened).length)}</summary>${ahead.map((d) => `<div class="card"><div><b>${esc(fmt(d.date))}</b><br>${esc(d.title)}</div><button class="plain" data-open="${esc(d.date)}" data-to="${d.opened ? '' : 1}">${d.opened ? s.close : s.open}</button></div>`).join('')}</details>`;
  $('blocked').innerHTML = state.blockedRows.map((b) => `<div class="card"><b>${esc(fmt(b.first))}${b.last === b.first ? '' : ` ${s.until} ${esc(fmt(b.last))}`}</b><button class="plain" data-unblock="${b.id}">${s.remove}</button></div>`).join('') || `<p class="note">${s.none}</p>`;
  $('restaurants').innerHTML = `<details><summary>${s.all(state.restaurants.length)}</summary>${state.restaurants.map((r) => `<div class="card"><div><b>${esc(r.name)}</b><br><span class="note">${esc(r.address)}${r.taken ? `. ${esc(s.booked(fmt(r.taken.date)))}` : ''}</span></div>${r.taken ? '' : `<button class="plain" data-used="${esc(r.id)}" data-to="${r.used ? '' : 1}">${r.used ? s.free : s.visited}</button>`}</div>`).join('')}</details>`;
}

$('content').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b || b.form) return;
  if (b.dataset.tell) {
    const booking = state.bookings.find((x) => String(x.id) === b.dataset.tell), r = state.restaurants.find((x) => x.id === booking.restaurant_id);
    if (!await copyText(reservedMessage(state.host, booking.name, r, fmt(booking.date)), b.closest('.booking').querySelector('textarea'))) return;
    b.textContent = t.copied; setTimeout(() => { b.textContent = t.copyTell; }, 2000);
    return;
  }
  if (b.dataset.remove && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t.callOffSure; return; }
  const d = b.dataset, openLists = [...document.querySelectorAll('#content details')].map((x) => x.open); b.disabled = true;
  if (d.booking) await act('/booking', { id: Number(d.booking), status: d.status });
  if (d.remove) await act('/delete', { id: Number(d.remove) });
  if ('read' in d) await act('/calendar', {});
  if (d.open) await act('/open', { date: d.open, open: Boolean(d.to) });
  if (d.unblock) await act('/unblock', { id: Number(d.unblock) });
  if (d.used) await act('/used', { restaurant: d.used, used: Boolean(d.to) });
  b.disabled = false;
  const lists = document.querySelectorAll('#content details');
  if (lists.length === openLists.length) lists.forEach((x, i) => { x.open = openLists[i]; });
};
if (manage) {
  $('blockForm').onsubmit = async (e) => { e.preventDefault(); if (await act('/block', { first: $('first').value, last: $('last').value })) e.target.reset(); };
  $('first').onchange = () => { $('last').min = $('first').value || '2027-01-01'; if ($('last').value < $('first').value) $('last').value = $('first').value; };
  $('addForm').onsubmit = async (e) => {
    e.preventDefault();
    const days = new FormData(e.target).getAll('day').map(Number);
    if (await act('/restaurant', { name: $('rName').value, address: $('rAddress').value, note: $('rNote').value, phone: $('rPhone').value, url: $('rUrl').value, days })) e.target.reset();
  };
  $('ask').value = t.askText;
  $('copyAsk').onclick = async () => {
    // Without the clipboard, the text stays selected in its own box.
    try { await navigator.clipboard.writeText($('ask').value); } catch { $('ask').focus(); $('ask').select(); if (!document.execCommand('copy')) return; }
    $('copyAsk').textContent = t.copied; setTimeout(() => { $('copyAsk').textContent = t.copyAsk; }, 2000);
  };
  $('print').onclick = () => window.print();
}
$('invite').setAttribute('aria-label', t.inviteTitle);
$('copy').onclick = async () => {
  if (!state) return;
  const text = t.invite(state.host || 'uns', `${location.origin}/friends`, state.friendsPassword);
  if (!await copyText(text)) return;
  $('copy').textContent = t.copied; setTimeout(() => { $('copy').textContent = t.copy; }, 2000);
};
if (manage) $('out').onclick = () => { leave(); say(); };
$('gateForm').onsubmit = async (e) => {
  e.preventDefault(); $('codeButton').disabled = true;
  const given = $('code').value.trim();
  try {
    const r = await fetch('/api/enter', { method: 'POST', headers: { authorization: 'Bearer ' + encodeURIComponent(given) }, body: JSON.stringify({ page: document.body.dataset.page }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'server');
    if (data.role !== (manage ? 'manager' : 'host')) throw new Error('other_code');
    password = given;
    try { localStorage.setItem(KEY, given); } catch { /* private window: works until the tab closes */ }
    await refresh();
  } catch (err) { say(err); }
  $('codeButton').disabled = false;
};
words();
if (password) refresh(); else $('gate').hidden = false;
