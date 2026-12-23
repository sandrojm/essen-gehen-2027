import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyEvenings } from '../src/calendar.js';

const event = (...lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n');
const read = (...events) => busyEvenings('BEGIN:VCALENDAR\r\n' + events.join('\r\n') + '\r\nEND:VCALENDAR', { from: '2027-01-01', to: '2027-11-30', person: 'Kim' }).map((d) => d.date);

test('only entries that touch the evening count, in Zurich time', () => {
  assert.deepEqual(read(event('DTSTART:20270119T170000Z', 'DTEND:20270119T220000Z', 'SUMMARY:Concert')), ['2027-01-19']);
  assert.deepEqual(read(event('DTSTART:20270120T133000Z', 'DTEND:20270120T143000Z', 'SUMMARY:Dance class')), []);
  // 18:30 to 19:30 in summer time
  assert.deepEqual(read(event('DTSTART:20270713T163000Z', 'DTEND:20270713T173000Z', 'SUMMARY:Drinks')), ['2027-07-13']);
  assert.deepEqual(read(event('DTSTART:20270713T210000Z', 'DTEND:20270713T220000Z', 'SUMMARY:Note at 23:00')), []);
  assert.deepEqual(read(event('DTSTART;TZID=Europe/London:20270119T170000', 'DTEND;TZID=Europe/London:20270119T173000', 'SUMMARY:Call')), ['2027-01-19']);
});

test('a trip covers each of its evenings but not the day of return', () => {
  assert.deepEqual(read(event('DTSTART:20270128T140000Z', 'DTEND:20270131T150000Z', 'SUMMARY:Ski weekend')), ['2027-01-28', '2027-01-29', '2027-01-30']);
});

test('free entries, birthdays and school holidays do not count; all-day ones need the name', () => {
  assert.deepEqual(read(
    event('DTSTART:20270119T170000Z', 'DTEND:20270119T220000Z', 'TRANSP:TRANSPARENT', 'SUMMARY:Maybe'),
    event('DTSTART:20270215T220000Z', 'DTEND:20270227T230000Z', 'SUMMARY:Sportferien'),
    event('DTSTART;VALUE=DATE:20270301', 'DTEND;VALUE=DATE:20270302', 'SUMMARY:Kimono shopping'),
    event('DTSTART;VALUE=DATE:20270303', 'DTEND;VALUE=DATE:20270305', 'SUMMARY:Paris\\, Kim'),
  ), ['2027-03-03', '2027-03-04']);
});

test('repeating entries follow their rule, deletions and moved occurrences', () => {
  const uid = 'UID:a';
  assert.deepEqual(read(
    event('DTSTART;TZID=Europe/Zurich:20261204T190000', 'DTEND;TZID=Europe/Zurich:20261204T200000', 'RRULE:FREQ=MONTHLY;BYDAY=1FR;UNTIL=20270605T000000Z', 'EXDATE;TZID=Europe/Zurich:20270305T190000', uid, 'SUMMARY:Run'),
    event('DTSTART;TZID=Europe/Zurich:20270408T190000', 'DTEND;TZID=Europe/Zurich:20270408T200000', 'RECURRENCE-ID;TZID=Europe/Zurich:20270402T190000', uid, 'SUMMARY:Run'),
  ), ['2027-01-01', '2027-02-05', '2027-04-08', '2027-05-07', '2027-06-04']);
});
