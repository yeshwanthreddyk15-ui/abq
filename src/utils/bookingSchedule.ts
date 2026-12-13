import {
  DINING_DATES,
  DINING_TIME_SLOTS,
  getTableHoldDurationMinutes,
} from '../constants';
import type { DiningBookingRecord, DiningTimeSlot } from '../types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const EDIT_TIME_WINDOW_MINUTES = 180; // ±3 hrs
export const EDIT_MAX_EXTENSION_DAYS = 1; // +1 day extension

export interface ActiveReservationSlot {
  bookingCode: string;
  dateKey: string;
  tableId: string;
  tableCapacity: number;
  startMinutes: number;
  durationMinutes: number;
  endMinutes: number;
}

export interface EditableDateOption {
  dateKey: string;
  label: string;
  badge: string;
}

export interface EditableSlotOption {
  slot: DiningTimeSlot;
  startMinutes: number;
  endMinutes: number;
  isCurrent: boolean;
  isOccupied: boolean;
}

/**
 * Formats a local Date into YYYY-MM-DD for stable date comparisons.
 */
export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date key forward or backward by deltaDays.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toDateKey(shifted);
}

/**
 * Resolves a booking UI dateId ('today', 'tomorrow', or 'custom-YYYY-MM-DD') to YYYY-MM-DD.
 */
export function resolveDateKey(
  targetDateId: string,
  now: Date = new Date(),
): string {
  if (targetDateId.startsWith('custom-')) {
    return targetDateId.slice('custom-'.length);
  }
  if (targetDateId === DINING_DATES[1].id) {
    return toDateKey(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
    );
  }
  return toDateKey(now);
}

/**
 * Formats a YYYY-MM-DD key into an explicit calendar date like 'Sat, Dec 12, 2026'.
 */
export function formatCalendarDateFromKey(dateKey: string): string {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const parsed = new Date(
    Number(yearStr),
    Number(monthStr) - 1,
    Number(dayStr),
  );
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return `${WEEKDAYS[parsed.getDay()]}, ${MONTHS[parsed.getMonth()].slice(
    0,
    3,
  )} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

/**
 * Formats a YYYY-MM-DD key for UI badges ('Today', 'Tomorrow', or 'Weekday, Mon DD').
 */
export function formatDateKeyDisplay(
  dateKey: string,
  now: Date = new Date(),
): string {
  const todayKey = toDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  if (dateKey === todayKey) {
    return DINING_DATES[0].label;
  }
  if (dateKey === tomorrowKey) {
    return DINING_DATES[1].label;
  }
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const parsed = new Date(
    Number(yearStr),
    Number(monthStr) - 1,
    Number(dayStr),
  );
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return `${WEEKDAYS[parsed.getDay()]}, ${MONTHS[parsed.getMonth()].slice(
    0,
    3,
  )} ${parsed.getDate()}`;
}

/**
 * Formats a reservation's date for Bookings & Past Orders:
 * - Done / past bookings always display the calendar date (e.g. 'Sat, Dec 12, 2026').
 * - Active upcoming bookings include Today/Tomorrow alongside the calendar date when applicable.
 */
export function formatBookingDateLabel(
  booking: Pick<DiningBookingRecord, 'dateKey' | 'dateLabel' | 'status'>,
  now: Date = new Date(),
): string {
  const resolvedKey = parseBookingDateKey(booking, now);
  if (!resolvedKey) {
    return booking.dateLabel;
  }
  const exactDate = formatCalendarDateFromKey(resolvedKey);
  if (booking.status !== 'booked') {
    return exactDate;
  }
  const todayKey = toDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  if (resolvedKey === todayKey) {
    return `Today, ${exactDate}`;
  }
  if (resolvedKey === tomorrowKey) {
    return `Tomorrow, ${exactDate}`;
  }
  return exactDate;
}

/**
 * Parses a 12-hour slot label like '02:00 PM' into minutes since midnight.
 */
export function parseSlotMinutes(slotLabel: string): number {
  const match = slotLabel.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return 0;
  }
  const rawHour = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();
  let hours24 = rawHour % 12;
  if (period === 'PM') {
    hours24 += 12;
  }
  return hours24 * 60 + minutes;
}

/**
 * Formats minutes since midnight into a padded 12-hour label such as '02:00 PM'.
 */
export function formatMinutesTo12Hour(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(
    2,
    '0',
  )} ${period}`;
}

/**
 * Returns true when half-open intervals [startA, endA) and [startB, endB) overlap.
 */
export function doIntervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

/**
 * Resolves the YYYY-MM-DD key from a DiningBookingRecord using dateKey or dateLabel.
 */
export function parseBookingDateKey(
  booking: Pick<DiningBookingRecord, 'dateKey' | 'dateLabel'>,
  now: Date = new Date(),
): string | null {
  if (booking.dateKey) {
    return booking.dateKey;
  }
  const trimmed = booking.dateLabel?.trim() || '';
  if (trimmed === DINING_DATES[0].label || trimmed.startsWith('Today,')) {
    return toDateKey(now);
  }
  if (trimmed === DINING_DATES[1].label || trimmed.startsWith('Tomorrow,')) {
    return addDaysToDateKey(toDateKey(now), 1);
  }
  return null;
}

/**
 * Builds deduplicated active reservation intervals, omitting finished ('done') bookings
 * and optionally excluding one bookingCode (used when rescheduling that booking).
 */
export function buildMergedActiveReservations(
  activeBookings: readonly DiningBookingRecord[],
  remoteReservations: readonly ActiveReservationSlot[],
  now: Date = new Date(),
  excludeBookingCode?: string,
): ActiveReservationSlot[] {
  const doneCodes = new Set(
    activeBookings
      .filter(item => item.status === 'done')
      .map(item => item.bookingCode),
  );
  const byCode = new Map<string, ActiveReservationSlot>();

  for (const item of remoteReservations) {
    if (
      item.bookingCode !== excludeBookingCode &&
      !doneCodes.has(item.bookingCode)
    ) {
      byCode.set(item.bookingCode, item);
    }
  }

  for (const booking of activeBookings) {
    if (
      booking.status !== 'booked' ||
      booking.bookingCode === excludeBookingCode ||
      !booking.table?.id
    ) {
      continue;
    }
    const bookingDateKey = parseBookingDateKey(booking, now);
    if (!bookingDateKey) {
      continue;
    }
    const startMinutes =
      typeof booking.startMinutes === 'number'
        ? booking.startMinutes
        : parseSlotMinutes(booking.timeLabel);
    const tableCapacity = booking.table.capacity || booking.guests;
    const durationMinutes =
      typeof booking.durationMinutes === 'number'
        ? booking.durationMinutes
        : getTableHoldDurationMinutes(tableCapacity);
    const endMinutes =
      typeof booking.endMinutes === 'number'
        ? booking.endMinutes
        : startMinutes + durationMinutes;

    byCode.set(booking.bookingCode, {
      bookingCode: booking.bookingCode,
      dateKey: bookingDateKey,
      tableId: booking.table.id,
      tableCapacity,
      startMinutes,
      durationMinutes,
      endMinutes,
    });
  }

  return Array.from(byCode.values());
}

/**
 * Computes allowed reschedule dates (original day and +1 day extension) for an existing booking.
 */
export function getEditableDateOptions(
  booking: DiningBookingRecord,
  now: Date = new Date(),
): EditableDateOption[] {
  const todayKey = toDateKey(now);
  const currentKey = parseBookingDateKey(booking, now) ?? todayKey;
  const anchorKey = booking.originalDateKey ?? currentKey;
  const extendedKey = addDaysToDateKey(anchorKey, EDIT_MAX_EXTENSION_DAYS);

  const candidates = [
    {
      dateKey: anchorKey,
      label: formatDateKeyDisplay(anchorKey, now),
      badge: 'Original Day',
    },
    {
      dateKey: extendedKey,
      label: formatDateKeyDisplay(extendedKey, now),
      badge: '+1 Day Extension',
    },
  ];

  const valid = candidates.filter(opt => opt.dateKey >= todayKey);
  return valid.length > 0 ? valid : [candidates[1]];
}

/**
 * Computes allowed reschedule slots within ±3 hrs of the booking's original time,
 * respecting real time on Today and excluding self-overlap while blocking conflicts
 * with other customers' table holds.
 */
export function getEditableSlotOptions(
  booking: DiningBookingRecord,
  targetDateKey: string,
  allBookings: readonly DiningBookingRecord[],
  remoteReservations: readonly ActiveReservationSlot[],
  now: Date = new Date(),
): EditableSlotOption[] {
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const anchorStart =
    booking.originalStartMinutes ??
    booking.startMinutes ??
    parseSlotMinutes(booking.timeLabel);
  const currentStart =
    booking.startMinutes ?? parseSlotMinutes(booking.timeLabel);
  const currentDateKey = parseBookingDateKey(booking, now) ?? todayKey;

  const holdDuration =
    booking.durationMinutes ??
    getTableHoldDurationMinutes(booking.table.capacity || booking.guests);
  const otherReservations = buildMergedActiveReservations(
    allBookings,
    remoteReservations,
    now,
    booking.bookingCode,
  );

  return DINING_TIME_SLOTS.flatMap(slot => {
    const startMinutes = parseSlotMinutes(slot.label);
    if (Math.abs(startMinutes - anchorStart) > EDIT_TIME_WINDOW_MINUTES) {
      return [];
    }
    if (targetDateKey === todayKey && startMinutes <= nowMinutes) {
      return [];
    }
    const endMinutes = startMinutes + holdDuration;
    const isCurrent =
      targetDateKey === currentDateKey && startMinutes === currentStart;

    const blockedByStatic =
      !isCurrent && slot.reservedTableIds.includes(booking.table.id);
    const blockedByOtherCustomer = otherReservations.some(
      res =>
        res.dateKey === targetDateKey &&
        res.tableId === booking.table.id &&
        doIntervalsOverlap(
          startMinutes,
          endMinutes,
          res.startMinutes,
          res.endMinutes,
        ),
    );

    return [
      {
        slot,
        startMinutes,
        endMinutes,
        isCurrent,
        isOccupied: blockedByStatic || blockedByOtherCustomer,
      },
    ];
  });
}
