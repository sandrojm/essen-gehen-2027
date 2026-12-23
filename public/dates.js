// Date rules shared by the browser and the server. Dates are 'YYYY-MM-DD' strings.
export const FIRST_DAY = '2026-12-01';
export const LAST_DAY = '2027-11-30';
export const LEAD_DAYS = 3;
// The book's vouchers do not combine with special event menus such as New Year's Eve.
const EVENT_DAYS = ['2026-12-31'];

export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().startsWith(s);
export const weekday = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
export const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const todayInZurich = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(now);
const within = (ranges, day) => ranges.some(([from, to]) => day >= from && day <= to);

// Returns '' when the day can be booked, otherwise the reason it cannot.
export function whyNot(day, restaurant, { today, busy = [], blocked = [] }) {
  if (day < FIRST_DAY || day > LAST_DAY) return 'outside';
  if (day < addDays(today, LEAD_DAYS)) return 'soon';
  if (busy.includes(day) || within(blocked, day)) return 'busy';
  if (EVENT_DAYS.includes(day) || within(restaurant.closed || [], day)) return 'closed';
  const days = restaurant.months?.[Number(day.slice(5, 7))] || restaurant.days;
  return days.includes(weekday(day)) ? '' : 'closed';
}
