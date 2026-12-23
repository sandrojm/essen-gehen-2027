import { drawMap } from './map.js';

const T = {
  en: {
    other: 'Deutsch', title: 'Your dinners', copy: 'Copy invitation', copied: 'Copied', out: 'Log out', signups: 'Sign-ups', map: 'Map', far: 'Gasthof Gyrenbad (8) is about 35 km out of the city. Zoom out to see it.', stillFree: 'Still free', wasThere: 'Visited', calendar: 'Family calendar', blocked: 'Evenings you block yourself', from: 'From', to: 'To', block: 'Block these evenings',
    restaurants: 'Restaurants', restaurantsNote: 'Mark one as visited if you went without a sign-up here.', addTitle: 'Add a restaurant', address: 'Address', kitchen: 'Kitchen', phone: 'Phone', openOn: 'Open for dinner on', add: 'Add restaurant',
    invite: (h, url, pw) => `Dinner with ${h || 'me'}? Pick a restaurant and an evening: ${url}\nPassword: ${pw}`, inviteTitle: 'Invitation',
    pending: 'Needs your answer', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled by guest', party: (name, n) => `${name}, table for ${n} including you.`,
    clash: 'Your calendar now has', table: 'Book the table and mention the voucher:', confirm: 'Confirm', decline: 'Decline', callOff: 'Call off', empty: 'No sign-ups yet. Copy the invitation and send it to your friends.', closed: (n) => `Declined and cancelled (${n})`,
    noCalendar: 'No calendar is connected yet, so evenings that are busy at home can still be booked.', unread: (e) => `The calendar could not be read: ${e}.`, stale: 'The last good answer is still in use.', paused: 'Sign-ups stay closed until it can be read.', waiting: 'The calendar has not been read yet. Sign-ups open once it has.',
    read: (d) => `Last read ${d}.`, privacy: 'Friends see these evenings as unavailable, never why.', readNow: 'Read calendar now', evenings: (n) => `${n} evenings closed by your calendar`, open: 'Open anyway', close: 'Close again',
    none: 'None so far.', remove: 'Remove', all: (n) => `All ${n} restaurants`, booked: (d) => `Booked for ${d}`, visited: 'Mark as visited', free: 'Make free again', until: 'to',
    errors: { too_many_tries: 'Too many wrong tries. Please wait 15 minutes.', not_configured: 'This page is not set up yet.', invalid: 'Something in the form is missing or not valid.', already_changed: 'This sign-up had already changed. The list is up to date again.', server: 'That did not work. Please try again.' },
  },
  de: {
    other: 'English', title: 'Deine Abendessen', copy: 'Einladung kopieren', copied: 'Kopiert', out: 'Abmelden', signups: 'Anmeldungen', map: 'Karte', far: 'Der Gasthof Gyrenbad (8) liegt rund 35 km ausserhalb der Stadt. Zoome heraus, um ihn zu sehen.', stillFree: 'Noch frei', wasThere: 'Besucht', calendar: 'Familienkalender', blocked: 'Abende, die du selbst sperrst', from: 'Von', to: 'Bis', block: 'Abende sperren',
    restaurants: 'Restaurants', restaurantsNote: 'Markiere ein Restaurant als besucht, wenn du ohne Anmeldung dort warst.', addTitle: 'Restaurant hinzufügen', address: 'Adresse', kitchen: 'Küche', phone: 'Telefon', openOn: 'Abends geöffnet am', add: 'Hinzufügen',
    invite: (h, url, pw) => `Essen mit ${h || 'mir'}? Such dir ein Restaurant und einen Abend aus: ${url}\nPasswort: ${pw}`, inviteTitle: 'Einladung',
    pending: 'Wartet auf deine Antwort', confirmed: 'Bestätigt', declined: 'Abgesagt', cancelled: 'Vom Gast abgesagt', party: (name, n) => `${name}, Tisch für ${n} mit dir.`,
    clash: 'In deinem Kalender steht jetzt', table: 'Tisch reservieren und den Gutschein erwähnen:', confirm: 'Bestätigen', decline: 'Ablehnen', callOff: 'Absagen', empty: 'Noch keine Anmeldungen. Kopiere die Einladung und schick sie deinen Freunden.', closed: (n) => `Abgelehnt und abgesagt (${n})`,
    noCalendar: 'Es ist noch kein Kalender verbunden. Abende, an denen zu Hause etwas los ist, können deshalb gebucht werden.', unread: (e) => `Der Kalender konnte nicht gelesen werden: ${e}.`, stale: 'Der letzte gute Stand gilt weiter.', paused: 'Anmeldungen bleiben zu, bis er gelesen werden kann.', waiting: 'Der Kalender wurde noch nicht gelesen. Danach öffnen die Anmeldungen.',
    read: (d) => `Zuletzt gelesen: ${d}.`, privacy: 'Freunde sehen nur, dass diese Abende nicht gehen, nie warum.', readNow: 'Kalender jetzt lesen', evenings: (n) => `${n} Abende durch den Kalender gesperrt`, open: 'Trotzdem öffnen', close: 'Wieder sperren',
    none: 'Noch keine.', remove: 'Entfernen', all: (n) => `Alle ${n} Restaurants`, booked: (d) => `Gebucht für ${d}`, visited: 'Als besucht markieren', free: 'Wieder freigeben', until: 'bis',
    errors: { too_many_tries: 'Zu viele falsche Versuche. Bitte warte 15 Minuten.', not_configured: 'Diese Seite ist noch nicht eingerichtet.', invalid: 'Im Formular fehlt etwas oder ist ungültig.', already_changed: 'Diese Anmeldung hatte sich schon geändert. Die Liste ist wieder aktuell.', server: 'Das hat nicht geklappt. Versuch es nochmals.' },
  },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stored = (k) => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } };
const password = stored('hostPassword');
let lang = stored('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let state;
const t = () => T[lang], locale = () => (lang === 'de' ? 'de-CH' : 'en-GB');
const fmt = (d) => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));

async function api(path = '', body) {
  const r = await fetch('/api/host' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + encodeURIComponent(password), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'server');
  return data;
}
const say = (e) => { $('status').textContent = e ? t().errors[e.message] || t().errors.server : ''; };
function leave() {
  try { sessionStorage.removeItem('hostPassword'); localStorage.removeItem('hostPassword'); } catch { /* nothing stored */ }
  location.replace('/');
}
async function refresh() {
  try { state = await api(); say(); draw(); return true; } catch (e) {
    if (e.message === 'wrong_code') leave(); else say(e);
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
  document.documentElement.lang = lang; document.title = t().title;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t()[el.dataset.t];
  $('lang').textContent = t().other;
  const day = new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', weekday: 'short' }), on = new Set([...document.querySelectorAll('[name=day]:checked')].map((x) => x.value));
  $('days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="day" value="${d}"${on.has(String(d)) ? ' checked' : ''}><span>${esc(day.format(Date.UTC(2027, 0, 3 + d)))}</span></label>`).join('');
}

function draw() {
  const s = t();
  $('content').hidden = false;
  const find = (id) => state.restaurants.find((r) => r.id === id) || { name: id, phone: '', url: '' };
  const link = (r) => [r.phone && `<a href="tel:${esc(r.phone.replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a>`, /^https?:\/\//.test(r.url) && `<a href="${esc(r.url)}" target="_blank" rel="noopener">Website</a>`].filter(Boolean).join(', ');
  const active = state.bookings.filter((b) => ['pending', 'confirmed'].includes(b.status)), closed = state.bookings.filter((b) => !active.includes(b));
  const clash = new Map(state.calendar.days.filter((d) => !d.opened).map((d) => [d.date, d.title]));
  const card = (b) => {
    const r = find(b.restaurant_id), live = active.includes(b);
    return `<div class="card"><div><h3>${esc(r.name)}, ${esc(fmt(b.date))}</h3><p>${esc(s.party(b.name, b.guests + 1))} ${esc(b.contact)}</p>${b.message ? `<p>“${esc(b.message)}”</p>` : ''}
    ${live && clash.has(b.date) ? `<p class="error">${s.clash}: ${esc(clash.get(b.date))}</p>` : ''}<p class="state ${esc(b.status)}">${esc(s[b.status])}</p>${live ? `<p class="note">${s.table} ${link(r)}</p>` : ''}</div>
    ${live ? `<div class="acts">${b.status === 'pending' ? `<button data-booking="${b.id}" data-status="confirmed">${s.confirm}</button>` : ''}<button class="plain" data-booking="${b.id}" data-status="declined">${b.status === 'pending' ? s.decline : s.callOff}</button></div>` : ''}</div>`;
  };
  $('bookings').innerHTML = (active.map(card).join('') || `<p>${s.empty}</p>`) + (closed.length ? `<details><summary>${s.closed(closed.length)}</summary>${closed.map(card).join('')}</details>` : '');

  drawMap($('map'), state.restaurants, (r) => `<b>${esc(r.name)}</b><br>${esc(r.address)}<br>${r.taken ? `<b>${esc(r.taken.name)}</b>, ${esc(fmt(r.taken.date))}` : r.used ? s.wasThere : s.stillFree}`);
  const c = state.calendar, ahead = c.days.filter((d) => d.date >= state.today);
  const trouble = c.error ? `${s.unread(c.error)} ${c.readAt ? s.stale : s.paused}` : c.readAt ? '' : s.waiting;
  $('calendar').innerHTML = !c.connected ? `<p class="alert">${s.noCalendar}</p>`
    : `${trouble ? `<p class="alert">${esc(trouble)}</p>` : ''}<p>${c.readAt ? esc(s.read(new Date(c.readAt).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }))) : ''} ${s.privacy}</p><p style="margin-top:12px"><button class="plain" data-read>${s.readNow}</button></p>
    <details><summary>${s.evenings(ahead.filter((d) => !d.opened).length)}</summary>${ahead.map((d) => `<div class="card"><div><b>${esc(fmt(d.date))}</b><br>${esc(d.title)}</div><button class="plain" data-open="${esc(d.date)}" data-to="${d.opened ? '' : 1}">${d.opened ? s.close : s.open}</button></div>`).join('')}</details>`;
  $('blocked').innerHTML = state.blockedRows.map((b) => `<div class="card"><b>${esc(fmt(b.first))}${b.last === b.first ? '' : ` ${s.until} ${esc(fmt(b.last))}`}</b><button class="plain" data-unblock="${b.id}">${s.remove}</button></div>`).join('') || `<p class="note">${s.none}</p>`;
  $('restaurants').innerHTML = `<details><summary>${s.all(state.restaurants.length)}</summary>${state.restaurants.map((r) => `<div class="card"><div><b>${esc(r.name)}</b><br><span class="note">${esc(r.address)}${r.taken ? `. ${esc(s.booked(fmt(r.taken.date)))}` : ''}</span></div>${r.taken ? '' : `<button class="plain" data-used="${esc(r.id)}" data-to="${r.used ? '' : 1}">${r.used ? s.free : s.visited}</button>`}</div>`).join('')}</details>`;
}

$('content').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b || b.form) return;
  const d = b.dataset, openLists = [...document.querySelectorAll('#content details')].map((x) => x.open); b.disabled = true;
  if (d.booking) await act('/booking', { id: Number(d.booking), status: d.status });
  if ('read' in d) await act('/calendar', {});
  if (d.open) await act('/open', { date: d.open, open: Boolean(d.to) });
  if (d.unblock) await act('/unblock', { id: Number(d.unblock) });
  if (d.used) await act('/used', { restaurant: d.used, used: Boolean(d.to) });
  b.disabled = false;
  const lists = document.querySelectorAll('#content details');
  if (lists.length === openLists.length) lists.forEach((x, i) => { x.open = openLists[i]; });
};
$('blockForm').onsubmit = async (e) => { e.preventDefault(); if (await act('/block', { first: $('first').value, last: $('last').value })) e.target.reset(); };
$('first').onchange = () => { $('last').min = $('first').value || '2026-12-01'; if ($('last').value < $('first').value) $('last').value = $('first').value; };
$('addForm').onsubmit = async (e) => {
  e.preventDefault();
  const days = new FormData(e.target).getAll('day').map(Number);
  if (await act('/restaurant', { name: $('rName').value, address: $('rAddress').value, note: $('rNote').value, phone: $('rPhone').value, url: $('rUrl').value, days })) e.target.reset();
};
$('copy').onclick = async () => {
  if (!state) return;
  const text = t().invite(state.host, location.origin, state.friendsPassword);
  try { await navigator.clipboard.writeText(text); $('copy').textContent = t().copied; setTimeout(() => { $('copy').textContent = t().copy; }, 2000); } catch { prompt(t().inviteTitle, text); }
};
$('out').onclick = leave;
$('lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; try { localStorage.setItem('lang', lang); } catch { /* not kept */ } words(); if (state) draw(); };
words();
if (password) refresh(); else location.replace('/');
