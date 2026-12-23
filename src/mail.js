// Emails the person who manages the bookings, through Resend.
const day = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
const isEmail = (s) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);

export function notice(booking, restaurant, link) {
  const cancelled = booking.status === 'cancelled';
  const lines = [
    `${restaurant.name}, ${day(booking.date)}`,
    `Gast: ${booking.name}, ${booking.contact}`,
    '',
    cancelled ? 'Der Gast hat abgesagt. Restaurant und Abend sind wieder frei. Falls der Tisch schon reserviert ist, bitte absagen.'
      : 'Bitte den Tisch reservieren, den Gutschein erwähnen und die Anmeldung danach bestätigen.',
    `Restaurant: ${[restaurant.phone, restaurant.url].filter(Boolean).join(', ') || restaurant.address}`,
    // The note itself is for the host's view only.
    ...(booking.message && !cancelled ? ['Der Gast hat eine persönliche Nachricht hinterlassen. Sie steht nur auf der Seite.'] : []),
    '',
    `Alle Anmeldungen: ${link}`,
  ];
  return {
    subject: `${cancelled ? 'Abgesagt' : 'Neue Anmeldung'}: ${booking.name.replace(/\s+/g, ' ')}, ${restaurant.name}, ${day(booking.date)}`,
    text: lines.join('\n'),
    ...(isEmail(booking.contact) ? { reply_to: booking.contact } : {}),
  };
}

// The key makes Resend ignore a repeat of the same email within a day.
export async function sendMail(env, mail, key) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(6000),
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': key },
    body: JSON.stringify({ from: 'Essen gehen <onboarding@resend.dev>', to: [env.NOTIFY_EMAIL], ...mail }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
