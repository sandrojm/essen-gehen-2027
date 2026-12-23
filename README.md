# Dinner booking page

A private page where friends sign up for dinner at one of the restaurants in the *Essen gehn! Zürich 2026/27* voucher book. One password opens the friends' view, another opens the host's view.

It runs as one Cloudflare Worker with a D1 database. The database and its tables are created on the first deploy and first visit.

## Rules the page follows

- Each restaurant can be visited once, because the book has one voucher for each. Each evening holds one dinner.
- A restaurant's closing days and announced holidays cannot be chosen. They are in `src/restaurants.js`.
- Dates run to 30 November 2027, when the vouchers end, and start three days from today. New Year's Eve is closed, because vouchers do not combine with special event menus.
- Evenings (18:00 to 22:00) that are busy in the connected calendar are closed. It is read every 15 minutes. All-day entries count only when they name `CALENDAR_PERSON`. Entries marked "free", birthdays and school holidays never count. Friends never see the reason.
- A sign-up holds its place until the host confirms or declines it. The table itself is booked with the restaurant by the host.

## Settings

Set these on the Worker under **Settings, Variables and Secrets**, as secrets. Never commit them: this repository is public.

| Name | What it is |
| --- | --- |
| `FRIENDS_PASSWORD` | Opens the friends' view |
| `HOST_PASSWORD` | Opens the host's view. Must differ from the other one |
| `HOST_NAME` | First name shown on the page |
| `CALENDAR_URL` | Optional. Google Calendar's "Secret address in iCal format" |
| `CALENDAR_PERSON` | Optional. Name that makes an all-day entry count |

## Develop

```sh
npm install
cp .dev.vars.example .dev.vars   # fill it in
npm run dev
npm test
```
