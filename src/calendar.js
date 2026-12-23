// Reads a Google Calendar's private iCal address and works out which evenings are busy.
import ICAL from 'ical.js';
import { addDays, isDate } from '../public/dates.js';

const EVENING = ['18:00', '22:00'];
// Entries that say nothing about an evening being busy: school holidays, birthdays, deadlines.
const IGNORE = /schulfrei|(sport|frühlings|sommer|herbst|weihnachts|schul)ferien|geburtstag|geburi|birthday|\bfrist\b|reminder/i;

const zurich = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', dateStyle: 'short', timeStyle: 'short' });
const wallOf = (ms) => zurich.format(ms).replace(' ', 'T');
const asUtc = (wall) => Date.parse(wall + ':00Z');
const shift = (wall, ms) => new Date(asUtc(wall) + ms).toISOString().slice(0, 16);

// Finds the instant at which clocks in `zone` show `wall`.
function instant(wall, zone) {
  const f = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' });
  let ms = asUtc(wall);
  for (let i = 0; i < 2; i++) ms += asUtc(wall) - asUtc(f.format(ms).replace(' ', 'T'));
  return ms;
}

// One iCal date value as Zurich clock time, 'YYYY-MM-DDTHH:MM'.
function toWall(params, value) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z?))?/.exec(value);
  if (!m) return null;
  const wall = `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}`;
  if (!m[4]) return wall;
  if (m[6]) return wallOf(asUtc(wall));
  const zone = /TZID="?([^;:"]+)/.exec(params)?.[1];
  if (!zone || zone === 'Europe/Zurich') return wall;
  try { return wallOf(instant(wall, zone)); } catch { return wall; }
}

function field(block, name) {
  const m = new RegExp(`^${name}((?:;[^:\\r\\n]*)?):(.*)$`, 'm').exec(block);
  return m && { params: m[1], value: m[2].trim() };
}
const wallField = (block, name) => { const f = field(block, name); return f && toWall(f.params, f.value); };

// Returns [{ date, title }] for each busy evening from `from` to `to`.
// `person`: all-day entries count only when they name this person, since the others are
// mostly notes and holidays. Entries marked "free" never count.
export function busyEvenings(ics, { from, to, person = '' }) {
  const blocks = ics.split('BEGIN:VEVENT').slice(1).map((b) => b.slice(0, b.indexOf('END:VEVENT')).replace(/\r?\n[ \t]/g, ''));
  const moved = new Map(); // series id -> occurrences that were edited on their own
  for (const b of blocks) {
    if (!b.includes('RECURRENCE-ID')) continue;
    const uid = field(b, 'UID')?.value;
    moved.set(uid, [...(moved.get(uid) || []), wallField(b, 'RECURRENCE-ID')]);
  }
  const names = person && new RegExp(`(^|[^\\p{L}])${person.replace(/[^\p{L}\p{N} -]/gu, '')}($|[^\\p{L}])`, 'iu');
  const found = new Map();

  for (const b of blocks) {
    if (/^TRANSP:TRANSPARENT/m.test(b) || /^STATUS:CANCELLED/m.test(b)) continue;
    const title = (field(b, 'SUMMARY')?.value || '').replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
    if (IGNORE.test(title)) continue;
    const startField = field(b, 'DTSTART'), start = wallField(b, 'DTSTART');
    if (!start) continue;
    const allDay = /^\d{8}$/.test(startField.value);
    if (allDay && !(names && names.test(title))) continue;
    let end = wallField(b, 'DTEND') || (allDay ? shift(start, 864e5) : start);
    if (allDay && end <= start) end = shift(start, 864e5);
    const length = asUtc(end) - asUtc(start);

    const mark = (s) => {
      const e = shift(s, length);
      for (let d = s.slice(0, 10) < from ? from : s.slice(0, 10); d <= to && `${d}T${EVENING[0]}` < e; d = addDays(d, 1)) {
        if (s < `${d}T${EVENING[1]}`) found.set(d, [...new Set([...(found.get(d) || []), title])]);
      }
    };
    const rule = !b.includes('RECURRENCE-ID') && field(b, 'RRULE');
    if (!rule) { mark(start); continue; }

    const skip = new Set(moved.get(field(b, 'UID')?.value));
    for (const m of b.matchAll(/^EXDATE([^:\r\n]*):(.*)$/gm)) for (const v of m[2].trim().split(',')) skip.add(toWall(m[1], v));
    const next = ICAL.Recur.fromString(rule.value).iterator(ICAL.Time.fromDateTimeString(start + ':00'));
    for (let i = 0, t; i < 10000 && (t = next.next()); i++) {
      const s = t.toString().slice(0, 16).padEnd(16, 'T00:00');
      if (s.slice(0, 10) > to) break;
      if (!skip.has(s)) mark(s);
    }
  }
  return [...found].filter(([d]) => isDate(d)).sort().map(([date, titles]) => ({ date, title: titles.join(', ') }));
}

// The messages appear in the host's view.
export async function fetchCalendar(url) {
  let r, body;
  try {
    r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    body = await r.text();
  } catch { throw new Error('Die Kalenderadresse ist nicht erreichbar'); }
  if (!r.ok || !body.startsWith('BEGIN:VCALENDAR')) throw new Error(`Unter der Kalenderadresse liegt kein Kalender (Antwort ${r.status})`);
  return body;
}
