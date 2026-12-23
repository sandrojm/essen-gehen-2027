# Dinner booking page

A private page where friends sign up for dinner at one of the restaurants in the *Essen gehn! Zürich 2026/27* voucher book. One password opens the friends' view, another opens the host's view. The host sees the dinners at `/host`; whoever manages the bookings confirms and cancels them at `/host#verwalten`, with the same password. Both are in German.

It runs on Vercel: static files in `public/`, one function in `api/`, and a Supabase Postgres database. The tables are created on the first visit.

## Rules the page follows

- Each restaurant can be visited once, because the book has one voucher for each. Each evening holds one dinner.
- A restaurant's closing days and announced holidays cannot be chosen. They are in `src/restaurants.js`.
- Dates run from January 2027 to 30 November 2027, when the vouchers end, and start three days from today.
- Every dinner is one friend with the host.
- Evenings (18:00 to 22:00) that are busy in the connected calendar are closed. It is read again when someone opens the page and the last answer is over 15 minutes old. All-day entries count only when they name `CALENDAR_PERSON`. Entries marked "free", birthdays and school holidays never count. Friends never see the reason.
- A sign-up holds its place until it is cancelled. Cancelling, by the guest or by the manager, removes it for good and frees the restaurant and the evening. The table itself is booked with the restaurant by the host.

- Everyone with the friends' password sees who is going where and when. Contact details are only on the managing page, messages only on the host's page.

The map tiles come from swisstopo.

## Settings

Set these in the Vercel project under **Settings, Environment Variables**, then redeploy. Never commit them: this repository is public.

| Name | What it is |
| --- | --- |
| `FRIENDS_PASSWORD` | Opens the friends' view |
| `HOST_PASSWORD` | Opens the host's view. Must differ from the other one |
| `HOST_NAME` | First name shown on the page |
| `POSTGRES_URL` | Added by Vercel when you connect a Supabase project under **Storage** |
| `SLACK_WEBHOOK_URL` | Optional. A Slack incoming webhook that gets a message for each sign-up and each cancellation by a guest. Anyone with this address can post to the channel |
| `CALENDAR_URL` | Optional. Google Calendar's "Secret address in iCal format" |
| `CALENDAR_PERSON` | Optional. Name that makes an all-day entry count |

## Develop

```sh
npm install
cp .dev.vars.example .dev.vars   # fill it in
npm run dev   # uses a throwaway in-memory database
npm test
```
