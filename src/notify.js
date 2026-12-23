// Tells the person who manages the bookings about changes, through a Slack incoming webhook.
const day = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
// Slack reads these three characters as markup, for example <!channel>.
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function notice(booking, restaurant, link) {
  const cancelled = booking.status === 'cancelled';
  return [
    `*${cancelled ? 'Abgesagt' : 'Neue Anmeldung'}: ${esc(restaurant.name)}, ${day(booking.date)}*`,
    `Gast: ${esc(booking.name)}, ${esc(booking.contact)}`,
    `Restaurant: ${esc([restaurant.phone, restaurant.url].filter(Boolean).join(', ') || restaurant.address)}`,
    // The note itself is for the host's view only.
    ...(booking.message && !cancelled ? ['Der Gast hat eine persönliche Nachricht hinterlassen. Sie steht nur auf der Seite.'] : []),
    cancelled ? 'Restaurant und Abend sind wieder frei. Falls der Tisch schon reserviert ist, bitte absagen.'
      : `Bitte den Tisch reservieren, den Gutschein erwähnen und danach <${link}|hier bestätigen>.`,
  ].join('\n');
}

export async function sendToSlack(env, text) {
  const r = await fetch(env.SLACK_WEBHOOK_URL, {
    method: 'POST', signal: AbortSignal.timeout(6000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, unfurl_links: false }),
  });
  if (!r.ok) throw new Error(`Slack ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
