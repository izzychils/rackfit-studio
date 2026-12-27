/**
 * When a parcel can arrive. Counted in business days on the shop's own
 * calendar, so an order placed on Friday night is not promised for Saturday.
 */
export interface DeliveryPolicy {
  id: string;
  name: string;
  /** Nigerian states this covers. */
  states: readonly string[];
  feeKobo: number;
  minDays: number;
  maxDays: number;
  /** Orders placed at or after this hour in Lagos start the next business day. */
  cutoffHour: number;
  /** Days nothing is packed or delivered, as yyyy-mm-dd. */
  blackout: readonly string[];
}

/** Lagos keeps one offset all year. */
const LAGOS_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const isoDay = (day: Date): string => day.toISOString().slice(0, 10);

/** Midnight UTC of the calendar day it is in Lagos, and the hour there. */
function lagos(now: Date): { day: Date; hour: number } {
  const there = new Date(now.getTime() + LAGOS_MS);
  return { day: new Date(`${isoDay(there)}T00:00:00Z`), hour: there.getUTCHours() };
}

const isOpen = (day: Date, blackout: ReadonlySet<string>): boolean =>
  day.getUTCDay() !== 0 && day.getUTCDay() !== 6 && !blackout.has(isoDay(day));

/** A shop closed for longer than this has not set its dates up. */
const SEARCH_DAYS = 400;

function addBusinessDays(from: Date, count: number, blackout: ReadonlySet<string>): Date {
  let day = from;
  let left = count;
  for (let i = 0; i < SEARCH_DAYS && left > 0; i++) {
    day = new Date(day.getTime() + DAY_MS);
    if (isOpen(day, blackout)) left--;
  }
  return day;
}

export interface DeliveryWindow {
  /** Earliest and latest day, as yyyy-mm-dd. */
  from: string;
  to: string;
}

/** The first and last day a parcel is expected, with time added to make a custom design. */
export function deliveryWindow(policy: DeliveryPolicy, now: Date, makingDays = 0): DeliveryWindow {
  const blackout = new Set(policy.blackout);
  const { day, hour } = lagos(now);
  // An order after the cutoff, or on a day the shop is shut, starts on the next open day.
  const start = hour < policy.cutoffHour && isOpen(day, blackout) ? day : addBusinessDays(day, 1, blackout);
  return {
    from: isoDay(addBusinessDays(start, makingDays + policy.minDays, blackout)),
    to: isoDay(addBusinessDays(start, makingDays + policy.maxDays, blackout)),
  };
}

const short = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const long = new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "Mon, 29 Dec – Fri, 2 Jan". */
export function formatWindow({ from, to }: DeliveryWindow): string {
  const [a, b] = [new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`)];
  return from === to ? long.format(a) : `${long.format(a)} – ${long.format(b)}`;
}

export const formatDay = (iso: string): string => short.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));

export const coversState = (policy: Pick<DeliveryPolicy, 'states'>, state: string): boolean => policy.states.includes(state);
