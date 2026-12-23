// Tells the person who manages the bookings about changes, through a Slack incoming webhook.
import { dinnerTitle } from '../public/dates.js';

const day = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
// Slack reads these three characters as markup, for example <!channel>.
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// Opens Google Calendar with the entry filled in. The guest's contact stays out of the shared calendar.
export function calendarLink(booking, restaurant) {
  const date = booking.date.replaceAll('-', '');
  const query = new URLSearchParams({
    action: 'TEMPLATE', text: dinnerTitle(booking.name, restaurant.name), dates: `${date}T190000/${date}T220000`, ctz: 'Europe/Zurich',
    location: `${restaurant.name}, ${restaurant.address}`, details: [restaurant.phone, restaurant.url, 'Gutschein mitnehmen'].filter(Boolean).join('\n'),
  });
  return `https://calendar.google.com/calendar/render?${query.toString().replaceAll('+', '%20')}`;
}

export function notice(booking, restaurant, link) {
  const cancelled = booking.status === 'cancelled';
  return [
    `*${cancelled ? 'Abgesagt' : 'Neue Anmeldung'}: ${esc(restaurant.name)}, ${day(booking.date)}*`,
    `Gast: ${esc(booking.name)}, ${esc(booking.contact)}`,
    `Restaurant: ${esc([restaurant.phone, restaurant.url].filter(Boolean).join(', ') || restaurant.address)}`,
    // The note itself is for the host's view only.
    ...(booking.message && !cancelled ? ['Der Gast hat eine persönliche Nachricht hinterlassen. Sie steht nur auf der Seite.'] : []),
    ...(cancelled ? ['Das Restaurant ist wieder frei. Falls der Tisch schon reserviert ist, bitte absagen. Falls das Essen im Kalender steht, den Eintrag bitte löschen, sonst bleibt der Abend gesperrt.']
      : [`Bitte den Tisch reservieren, den Gutschein erwähnen und danach <${link}|hier bestätigen>.`, `<${calendarLink(booking, restaurant)}|In den Kalender>`]),
  ].join('\n');
}

export async function sendToSlack(env, text) {
  const r = await fetch(env.SLACK_WEBHOOK_URL, {
    method: 'POST', signal: AbortSignal.timeout(6000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, unfurl_links: false }),
  });
  if (!r.ok) throw new Error(`Slack ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
