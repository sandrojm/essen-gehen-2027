import { drawMap } from './map.js';
import { dinnerTitle } from './dates.js';

// Two pages for the same password: /host shows the host the dinners, /host#verwalten is where they are managed.
const manage = location.hash === '#verwalten';
const t = {
  title: manage ? 'Buchungen verwalten' : 'Essen mit mir!', copy: 'Einladung kopieren', copied: 'Kopiert', out: 'Abmelden', signups: manage ? 'Anmeldungen' : 'Deine Dates!', dinner: (r, guest) => `${r} mit ${guest}`, noDates: 'Noch keine Dates. Das ändert sich bestimmt bald!', map: 'Karte', far: 'Der Gasthof Gyrenbad (8) liegt rund 35 km ausserhalb der Stadt. Zoome heraus, um ihn zu sehen.', stillFree: 'Noch frei', wasThere: 'Besucht', calendar: 'Familienkalender', blocked: 'Abende, die du selbst sperrst', from: 'Von', to: 'Bis', block: 'Abende sperren',
  restaurants: 'Restaurants', restaurantsNote: 'Markiere ein Restaurant als besucht, wenn du ohne Anmeldung dort warst.', addTitle: 'Restaurant hinzufügen', address: 'Adresse', kitchen: 'Küche', phone: 'Telefon', openOn: 'Abends geöffnet am', add: 'Hinzufügen',
  invite: (h, url, pw) => `Essen mit ${h || 'mir'}? Such dir ein Restaurant und einen Abend aus: ${url}\nPasswort: ${pw}`, inviteTitle: 'Einladung',
  pending: 'Wartet auf deine Antwort', confirmed: 'Bestätigt', declined: 'Abgesagt', cancelled: 'Vom Gast abgesagt', note: (h) => `Mit persönlicher Nachricht. Der Text steht nur ${h ? `auf der Seite von ${h}` : 'auf der anderen Seite'}.`,
  unsent: (n) => `${n === 1 ? 'Zu einer Änderung' : `Zu ${n} Änderungen`} ging noch keine Slack-Nachricht raus. Der Versand wird automatisch wiederholt.`,
  clash: 'In deinem Kalender steht jetzt', table: 'Tisch reservieren und den Gutschein erwähnen:', confirm: 'Bestätigen', decline: 'Ablehnen', callOff: 'Absagen', erase: 'Löschen', eraseSure: 'Endgültig löschen?', empty: 'Noch keine Anmeldungen. Kopiere die Einladung und schick sie deinen Freunden.', closed: (n) => `Abgelehnt und abgesagt (${n})`,
  noCalendar: 'Es ist noch kein Kalender verbunden. Abende, an denen zu Hause etwas los ist, können deshalb gebucht werden.', unread: (e) => `Der Kalender konnte nicht gelesen werden: ${e}.`, stale: 'Der letzte gute Stand gilt weiter.', paused: 'Anmeldungen bleiben zu, bis er gelesen werden kann.', waiting: 'Der Kalender wurde noch nicht gelesen. Danach öffnen die Anmeldungen.',
  read: (d) => `Zuletzt gelesen: ${d}.`, privacy: 'Freunde sehen nur, dass diese Abende nicht gehen, nie warum.', readNow: 'Kalender jetzt lesen', evenings: (n) => `${n} Abende durch den Kalender gesperrt`, open: 'Trotzdem öffnen', close: 'Wieder sperren',
  none: 'Noch keine.', remove: 'Entfernen', all: (n) => `Alle ${n} Restaurants`, booked: (d) => `Gebucht für ${d}`, visited: 'Als besucht markieren', free: 'Wieder freigeben', until: 'bis',
  errors: { too_many_tries: 'Zu viele falsche Versuche. Bitte warte 15 Minuten.', not_configured: 'Diese Seite ist noch nicht eingerichtet.', invalid: 'Im Formular fehlt etwas oder ist ungültig.', already_changed: 'Diese Anmeldung hatte sich schon geändert. Die Liste ist wieder aktuell.', server: 'Das hat nicht geklappt. Versuch es nochmals.' },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stored = (k) => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } };
const password = stored('hostPassword');
let state;
const fmt = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));

async function api(path = '', body) {
  const r = await fetch('/api/host' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + encodeURIComponent(password), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'server');
  return data;
}
const say = (e) => { $('status').textContent = e ? t.errors[e.message] || t.errors.server : ''; };
function leave() {
  try { sessionStorage.removeItem('hostPassword'); localStorage.removeItem('hostPassword'); } catch { /* nothing stored */ }
  location.replace('/' + location.hash);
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
  document.title = t.title;
  $('title').textContent = t.title; $('signups').textContent = t.signups;
  for (const el of document.querySelectorAll('[data-manage]')) el.hidden = !manage;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t[el.dataset.t];
  const day = new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'short' }), on = new Set([...document.querySelectorAll('[name=day]:checked')].map((x) => x.value));
  $('days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="day" value="${d}"${on.has(String(d)) ? ' checked' : ''}><span>${esc(day.format(Date.UTC(2027, 0, 3 + d)))}</span></label>`).join('');
}

function draw() {
  const s = t;
  $('content').hidden = false;
  const find = (id) => state.restaurants.find((r) => r.id === id) || { name: id, phone: '', url: '' };
  const link = (r) => [r.phone && `<a href="tel:${esc(r.phone.replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a>`, /^https?:\/\//.test(r.url) && `<a href="${esc(r.url)}" target="_blank" rel="noopener">Website</a>`].filter(Boolean).join(', ');
  const active = state.bookings.filter((b) => ['pending', 'confirmed'].includes(b.status)), closed = state.bookings.filter((b) => !active.includes(b));
  const clash = new Map(state.calendar.days.filter((d) => !d.opened).map((d) => [d.date, d.title]));
  const card = (b) => {
    const r = find(b.restaurant_id), live = active.includes(b);
    return `<div class="card"><div><h3>${esc(r.name)}, ${esc(fmt(b.date))}</h3><p>${esc(b.name)}, ${esc(b.contact)}</p>${b.message ? `<p class="note">${esc(s.note(state.host))}</p>` : ''}
    ${live && clash.has(b.date) && clash.get(b.date) !== dinnerTitle(b.name, r.name) ? `<p class="error">${s.clash}: ${esc(clash.get(b.date))}</p>` : ''}<p class="state ${esc(b.status)}">${esc(s[b.status])}</p>${live ? `<p class="note">${s.table} ${link(r)}</p>` : ''}</div>
    ${live ? `<div class="acts">${b.status === 'pending' ? `<button data-booking="${b.id}" data-status="confirmed">${s.confirm}</button>` : ''}<button class="plain" data-booking="${b.id}" data-status="declined">${b.status === 'pending' ? s.decline : s.callOff}</button></div>` : `<button class="plain" data-erase="${b.id}">${s.erase}</button>`}</div>`;
  };
  const dates = active.map((b) => `<li><span class="when">${esc(fmt(b.date))}</span><h3>${esc(s.dinner(find(b.restaurant_id).name, b.name))}</h3>${b.message ? `<p>${esc(b.message)}</p>` : ''}</li>`);
  $('bookings').innerHTML = !manage ? (dates.length ? `<ul class="dates">${dates.join('')}</ul>` : `<p>${s.noDates}</p>`) : (state.unsent ? `<p class="alert">${esc(s.unsent(state.unsent))}</p>` : '') + (active.map(card).join('') || `<p>${s.empty}</p>`) + (closed.length ? `<details><summary>${s.closed(closed.length)}</summary>${closed.map(card).join('')}</details>` : '');

  drawMap($('map'), state.restaurants, (r) => `<h3>${esc(r.name)}</h3>${esc(r.address)}<br>${r.taken ? `<span class="name">${esc(r.taken.name)}</span> ${esc(fmt(r.taken.date))}` : r.used ? s.wasThere : s.stillFree}`);
  if (!manage) return;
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
  if (b.dataset.erase && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t.eraseSure; return; }
  const d = b.dataset, openLists = [...document.querySelectorAll('#content details')].map((x) => x.open); b.disabled = true;
  if (d.booking) await act('/booking', { id: Number(d.booking), status: d.status });
  if (d.erase) await act('/delete', { id: Number(d.erase) });
  if ('read' in d) await act('/calendar', {});
  if (d.open) await act('/open', { date: d.open, open: Boolean(d.to) });
  if (d.unblock) await act('/unblock', { id: Number(d.unblock) });
  if (d.used) await act('/used', { restaurant: d.used, used: Boolean(d.to) });
  b.disabled = false;
  const lists = document.querySelectorAll('#content details');
  if (lists.length === openLists.length) lists.forEach((x, i) => { x.open = openLists[i]; });
};
$('blockForm').onsubmit = async (e) => { e.preventDefault(); if (await act('/block', { first: $('first').value, last: $('last').value })) e.target.reset(); };
$('first').onchange = () => { $('last').min = $('first').value || '2027-01-01'; if ($('last').value < $('first').value) $('last').value = $('first').value; };
$('addForm').onsubmit = async (e) => {
  e.preventDefault();
  const days = new FormData(e.target).getAll('day').map(Number);
  if (await act('/restaurant', { name: $('rName').value, address: $('rAddress').value, note: $('rNote').value, phone: $('rPhone').value, url: $('rUrl').value, days })) e.target.reset();
};
$('copy').onclick = async () => {
  if (!state) return;
  const text = t.invite(state.host, location.origin, state.friendsPassword);
  try { await navigator.clipboard.writeText(text); $('copy').textContent = t.copied; setTimeout(() => { $('copy').textContent = t.copy; }, 2000); } catch { prompt(t.inviteTitle, text); }
};
$('out').onclick = leave;
words();
if (password) refresh(); else location.replace('/' + location.hash);
window.onhashchange = () => location.reload();
