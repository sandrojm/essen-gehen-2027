# Dinner booking page

A private page where friends sign up for dinner at one of the restaurants in the *Essen gehn! Zürich 2026/27* voucher book. Everything is in German.

| Page | Who it is for | Password |
| --- | --- | --- |
| `/friends` | Friends see the map and pick a restaurant and an evening | `FRIENDS_PASSWORD` |
| `/isa` | The host sees who comes when, with their personal notes, and can copy an invitation | `HOST_PASSWORD` |
| `/manage` | Whoever manages the bookings marks tables as reserved, cancels, and blocks evenings | `MANAGE_PASSWORD` |

It runs on Vercel: static files in `public/`, one function in `api/`, and a Supabase Postgres database. The tables are created on the first visit.

## Rules the page follows

- Each restaurant can be visited once, because the book has one voucher for each. Each evening holds one dinner.
- A restaurant's closing days and announced holidays cannot be chosen. They are in `src/restaurants.js`.
- Dates run from January 2027 to 30 November 2027, when the vouchers end, and start three days from today.
- Every dinner is one friend with the host.
- Evenings (18:00 to 22:00) that are busy in the connected calendar are closed. It is read again when someone opens the page and the last answer is over 15 minutes old. All-day entries count only when they name `CALENDAR_PERSON`. Entries marked "free", birthdays and school holidays never count. Friends never see the reason.
- A sign-up holds its place until it is cancelled. Only the manager can cancel. That removes it for good and frees the restaurant and the evening. The table itself is booked with the restaurant by the manager.

- Everyone with the friends' password sees who is going where and when. Contact details are only on the managing page, messages only on the host's page.

The map tiles come from swisstopo.

## Settings

Set these in the Vercel project under **Settings, Environment Variables**, then redeploy. Never commit them: this repository is public.

| Name | What it is |
| --- | --- |
| `FRIENDS_PASSWORD` | Opens `/friends` |
| `HOST_PASSWORD` | Opens `/isa` |
| `MANAGE_PASSWORD` | Opens `/manage`. All three passwords must differ |
| `HOST_NAME` | First name shown on the page |
| `KIDS_NAMES` | Optional: the children's names for the letter on `/friends`, such as `Anna & Ben`. Sent only after the password |
| `POSTGRES_URL` | Added by Vercel when you connect a Supabase project under **Storage** |
| `SLACK_WEBHOOK_URL` | Optional. A Slack incoming webhook that gets a message for each sign-up. Anyone with this address can post to the channel |
| `CALENDAR_URL` | Optional. Google Calendar's "Secret address in iCal format" |
| `CALENDAR_PERSON` | Optional. Name that makes an all-day entry count |

`public/qr-isa.png` holds the address of `/isa` on the live site. Make a new one if the address changes. `/manage` adds the password for `/isa` below it in the browser.

## Develop

```sh
npm install
cp .dev.vars.example .dev.vars   # fill it in
npm run dev   # uses a throwaway in-memory database
npm test
```
