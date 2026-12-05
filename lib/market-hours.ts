/**
 * NYSE regular-session calendar, in America/New_York wall-clock time.
 *
 * Shared by the cron Worker (cron-worker/index.ts — only fetch while the
 * market is open, plus one post-close tick) and the app's SWR cache (serve the
 * settled closing data while the market is shut instead of re-fetching
 * upstream). Dependency-free: Intl.DateTimeFormat carries the DST rules.
 *
 * Holidays are computed from NYSE rules (Rule 7.2), which match the published
 * 2026–2027 calendars (see market-hours.test.ts). Unscheduled closures
 * (national days of mourning, weather) are not modelled.
 */

const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

/** Minutes after the close before a fetch counts as "closing" data (quotes are ~15 min delayed). */
export const CLOSE_SETTLE_MIN = 15;

/** A calendar date in New York, as Y-M-D (month 1-12). */
export interface EtDate {
    y: number;
    m: number;
    d: number;
}

const etFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
});

/** New York date and minutes-past-midnight for an instant. */
export function etParts(now: Date): EtDate & { minutes: number } {
    const p: Record<string, string> = {};
    for (const part of etFormat.formatToParts(now)) p[part.type] = part.value;
    return { y: +p.year, m: +p.month, d: +p.day, minutes: (+p.hour % 24) * 60 + +p.minute };
}

// Calendar arithmetic on plain dates — via UTC so no local-zone DST leaks in.
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const weekday = (y: number, m: number, d: number) => utc(y, m, d).getUTCDay(); // 0 = Sun
const key = (y: number, m: number, d: number) =>
    `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function addDays({ y, m, d }: EtDate, days: number): EtDate {
    const t = utc(y, m, d);
    t.setUTCDate(t.getUTCDate() + days);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** The n-th (1-based) given weekday of a month; n = -1 for the last. */
function nthWeekday(y: number, m: number, dow: number, n: number): number {
    if (n > 0) {
        const first = weekday(y, m, 1);
        return 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
    }
    const lastDay = utc(y, m + 1, 0).getUTCDate();
    return lastDay - ((weekday(y, m, lastDay) - dow + 7) % 7);
}

/** Western (Gregorian) Easter Sunday — anonymous Gregorian algorithm. */
function easter(y: number): EtDate {
    const a = y % 19;
    const b = Math.floor(y / 100);
    const c = y % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { y, m: month, d: day };
}

/** Fixed-date holiday moved off the weekend: Saturday → Friday, Sunday → Monday. */
function observed(y: number, m: number, d: number): string {
    const dow = weekday(y, m, d);
    const shift = dow === 6 ? -1 : dow === 0 ? 1 : 0;
    const o = addDays({ y, m, d }, shift);
    return key(o.y, o.m, o.d);
}

const holidayCache = new Map<number, Set<string>>();

/** NYSE full-day holidays for a year, as YYYY-MM-DD keys. */
export function nyseHolidays(y: number): Set<string> {
    const cached = holidayCache.get(y);
    if (cached) return cached;
    const gf = addDays(easter(y), -2);
    const days = [
        // New Year's Day: Sunday → Monday; on a Saturday it is NOT moved back
        // into the prior year (NYSE trades that Friday, Dec 31).
        weekday(y, 1, 1) === 6 ? null : observed(y, 1, 1),
        key(y, 1, nthWeekday(y, 1, 1, 3)), // Martin Luther King Jr. Day — 3rd Mon Jan
        key(y, 2, nthWeekday(y, 2, 1, 3)), // Washington's Birthday — 3rd Mon Feb
        key(gf.y, gf.m, gf.d), // Good Friday
        key(y, 5, nthWeekday(y, 5, 1, -1)), // Memorial Day — last Mon May
        observed(y, 6, 19), // Juneteenth
        observed(y, 7, 4), // Independence Day
        key(y, 9, nthWeekday(y, 9, 1, 1)), // Labor Day — 1st Mon Sep
        key(y, 11, nthWeekday(y, 11, 4, 4)), // Thanksgiving — 4th Thu Nov
        observed(y, 12, 25), // Christmas
    ].filter((k): k is string => k !== null);
    const set = new Set(days);
    holidayCache.set(y, set);
    return set;
}

export function isTradingDay({ y, m, d }: EtDate): boolean {
    const dow = weekday(y, m, d);
    return dow !== 0 && dow !== 6 && !nyseHolidays(y).has(key(y, m, d));
}

/**
 * Close of a trading day, in ET minutes past midnight. 13:00 on the day after
 * Thanksgiving, and on July 3 / December 24 when those are trading days.
 */
export function closeMinutes(date: EtDate): number {
    const { y, m, d } = date;
    if (m === 11 && d === nthWeekday(y, 11, 4, 4) + 1) return EARLY_CLOSE_MIN;
    if ((m === 7 && d === 3) || (m === 12 && d === 24)) return EARLY_CLOSE_MIN;
    return CLOSE_MIN;
}

/** True during the NYSE regular session (09:30 ≤ t < close, ET, trading days only). */
export function isMarketOpen(now: Date): boolean {
    const p = etParts(now);
    return isTradingDay(p) && p.minutes >= OPEN_MIN && p.minutes < closeMinutes(p);
}

/** True when `now` is after today's close on a trading day (the post-close tick's window). */
export function isAfterCloseOnTradingDay(now: Date): boolean {
    const p = etParts(now);
    return isTradingDay(p) && p.minutes >= closeMinutes(p);
}

/** Instant of a New York wall-clock time (handles EST/EDT). */
function etInstant({ y, m, d }: EtDate, minutes: number): number {
    // Guess with the EST offset, then correct by the actual offset at that guess.
    const guess = Date.UTC(y, m - 1, d, 0, minutes) + 5 * 3_600_000;
    const p = etParts(new Date(guess));
    const drift = Date.UTC(p.y, p.m - 1, p.d, 0, p.minutes) - Date.UTC(y, m - 1, d, 0, minutes);
    return guess - drift;
}

/**
 * When the market is closed: the instant the most recent session's close
 * settled (close + CLOSE_SETTLE_MIN). Data fetched at or after it is the
 * closing data and stays current until the next open. Null while the market is
 * open (or within the settle window), when live data should be fetched.
 */
export function settledCloseBefore(now: Date): number | null {
    if (isMarketOpen(now)) return null;
    let day: EtDate = etParts(now);
    for (let i = 0; i < 10; i++, day = addDays(day, -1)) {
        if (!isTradingDay(day)) continue;
        const settled = etInstant(day, closeMinutes(day) + CLOSE_SETTLE_MIN);
        if (settled <= now.getTime()) return settled;
        // Today, before its open (or between close and settle): look further back,
        // unless we're in the settle window — then fetch live.
        if (etInstant(day, closeMinutes(day)) <= now.getTime()) return null;
    }
    return null;
}
