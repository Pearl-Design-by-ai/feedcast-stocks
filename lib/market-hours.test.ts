import { describe, expect, it } from 'vitest';
import {
    closeMinutes,
    isAfterCloseOnTradingDay,
    isMarketOpen,
    isTradingDay,
    nyseHolidays,
    settledCloseBefore,
} from './market-hours';

const at = (iso: string) => new Date(iso);

describe('nyseHolidays', () => {
    // Published NYSE calendars.
    it('matches 2026', () => {
        expect([...nyseHolidays(2026)].sort()).toEqual([
            '2026-01-01', // New Year's Day
            '2026-01-19', // MLK
            '2026-02-16', // Washington's Birthday
            '2026-04-03', // Good Friday
            '2026-05-25', // Memorial Day
            '2026-06-19', // Juneteenth
            '2026-07-03', // Independence Day (Jul 4 is a Saturday)
            '2026-09-07', // Labor Day
            '2026-11-26', // Thanksgiving
            '2026-12-25', // Christmas
        ]);
    });

    it('matches 2027', () => {
        expect([...nyseHolidays(2027)].sort()).toEqual([
            '2027-01-01',
            '2027-01-18',
            '2027-02-15',
            '2027-03-26', // Good Friday (Easter Mar 28)
            '2027-05-31',
            '2027-06-18', // Juneteenth observed (Jun 19 is a Saturday)
            '2027-07-05', // Independence Day observed (Jul 4 is a Sunday)
            '2027-09-06',
            '2027-11-25',
            '2027-12-24', // Christmas observed (Dec 25 is a Saturday)
        ]);
    });

    it('does not pull a Saturday New Year back into December', () => {
        // Jan 1 2022 was a Saturday — NYSE traded Fri Dec 31 2021.
        expect(nyseHolidays(2021).has('2021-12-31')).toBe(false);
        expect(nyseHolidays(2022).has('2021-12-31')).toBe(false);
        expect(isTradingDay({ y: 2021, m: 12, d: 31 })).toBe(true);
    });
});

describe('closeMinutes (early closes)', () => {
    const ONE_PM = 13 * 60;
    const FOUR_PM = 16 * 60;
    it('closes at 13:00 the day after Thanksgiving and on Christmas Eve', () => {
        expect(closeMinutes({ y: 2026, m: 11, d: 27 })).toBe(ONE_PM);
        expect(closeMinutes({ y: 2026, m: 12, d: 24 })).toBe(ONE_PM);
        expect(closeMinutes({ y: 2027, m: 11, d: 26 })).toBe(ONE_PM);
    });

    it('closes at 13:00 on a trading-day July 3', () => {
        expect(closeMinutes({ y: 2025, m: 7, d: 3 })).toBe(ONE_PM);
    });

    it('has no early close when the eve is itself the holiday or a regular day', () => {
        // 2026: Jul 3 is the observed holiday; 2027: Dec 24 is, Jul 2 / Dec 23 are full days.
        expect(isTradingDay({ y: 2026, m: 7, d: 3 })).toBe(false);
        expect(isTradingDay({ y: 2027, m: 12, d: 24 })).toBe(false);
        expect(closeMinutes({ y: 2026, m: 7, d: 2 })).toBe(FOUR_PM);
        expect(closeMinutes({ y: 2027, m: 7, d: 2 })).toBe(FOUR_PM);
        expect(closeMinutes({ y: 2027, m: 12, d: 23 })).toBe(FOUR_PM);
    });
});

describe('isMarketOpen', () => {
    it('opens at 09:30 and closes at 16:00 ET under EST', () => {
        // Fri Mar 6 2026 — EST (UTC-5).
        expect(isMarketOpen(at('2026-03-06T14:29:00Z'))).toBe(false);
        expect(isMarketOpen(at('2026-03-06T14:30:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-03-06T20:59:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-03-06T21:00:00Z'))).toBe(false);
    });

    it('follows the spring-forward switch (Mar 8 2026)', () => {
        // Mon Mar 9 2026 — EDT (UTC-4).
        expect(isMarketOpen(at('2026-03-09T13:29:00Z'))).toBe(false);
        expect(isMarketOpen(at('2026-03-09T13:30:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-03-09T19:59:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-03-09T20:00:00Z'))).toBe(false);
    });

    it('follows the fall-back switch (Nov 1 2026)', () => {
        // Fri Oct 30 2026 EDT, Mon Nov 2 2026 EST.
        expect(isMarketOpen(at('2026-10-30T13:30:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-11-02T13:30:00Z'))).toBe(false);
        expect(isMarketOpen(at('2026-11-02T14:30:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-11-02T20:30:00Z'))).toBe(true);
    });

    it('follows the 2027 DST switches (Mar 14, Nov 7)', () => {
        expect(isMarketOpen(at('2027-03-12T13:45:00Z'))).toBe(false); // Fri, EST 08:45
        expect(isMarketOpen(at('2027-03-15T13:45:00Z'))).toBe(true); // Mon, EDT 09:45
        expect(isMarketOpen(at('2027-11-05T19:30:00Z'))).toBe(true); // Fri, EDT 15:30
        expect(isMarketOpen(at('2027-11-08T13:45:00Z'))).toBe(false); // Mon, EST 08:45
    });

    it('is closed on weekends and holidays', () => {
        expect(isMarketOpen(at('2026-03-07T16:00:00Z'))).toBe(false); // Saturday
        expect(isMarketOpen(at('2026-04-03T16:00:00Z'))).toBe(false); // Good Friday
        expect(isMarketOpen(at('2026-07-03T16:00:00Z'))).toBe(false); // Independence Day observed
        expect(isMarketOpen(at('2027-07-05T16:00:00Z'))).toBe(false);
    });

    it('closes at 13:00 ET on early-close days', () => {
        // Fri Nov 27 2026 — EST.
        expect(isMarketOpen(at('2026-11-27T17:59:00Z'))).toBe(true);
        expect(isMarketOpen(at('2026-11-27T18:00:00Z'))).toBe(false);
        // Thu Dec 24 2026.
        expect(isMarketOpen(at('2026-12-24T18:00:00Z'))).toBe(false);
    });
});

describe('isAfterCloseOnTradingDay (post-close tick at 21:15 UTC)', () => {
    it('runs after a regular session under EDT and EST', () => {
        expect(isAfterCloseOnTradingDay(at('2026-03-09T21:15:00Z'))).toBe(true); // 17:15 EDT
        expect(isAfterCloseOnTradingDay(at('2026-03-06T21:15:00Z'))).toBe(true); // 16:15 EST
    });

    it('runs after an early close', () => {
        expect(isAfterCloseOnTradingDay(at('2026-11-27T21:15:00Z'))).toBe(true);
    });

    it('skips holidays', () => {
        expect(isAfterCloseOnTradingDay(at('2026-04-03T21:15:00Z'))).toBe(false);
        expect(isAfterCloseOnTradingDay(at('2026-12-25T21:15:00Z'))).toBe(false);
        expect(isAfterCloseOnTradingDay(at('2027-12-24T21:15:00Z'))).toBe(false);
    });

    it('is false before the close', () => {
        expect(isAfterCloseOnTradingDay(at('2026-03-06T20:00:00Z'))).toBe(false);
    });
});

describe('settledCloseBefore', () => {
    const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());

    it('is null while the market is open', () => {
        expect(settledCloseBefore(at('2026-03-09T15:00:00Z'))).toBeNull();
    });

    it('is null inside the 15-minute settle window after the close', () => {
        expect(settledCloseBefore(at('2026-03-06T21:05:00Z'))).toBeNull();
        expect(iso(settledCloseBefore(at('2026-03-06T21:15:00Z')))).toBe('2026-03-06T21:15:00.000Z');
    });

    it('points a weekend (across spring-forward) back to Friday 16:15 EST', () => {
        expect(iso(settledCloseBefore(at('2026-03-07T12:00:00Z')))).toBe('2026-03-06T21:15:00.000Z');
        expect(iso(settledCloseBefore(at('2026-03-09T11:00:00Z')))).toBe('2026-03-06T21:15:00.000Z'); // Mon 07:00 EDT
    });

    it('points across fall-back to Friday 16:15 EDT', () => {
        expect(iso(settledCloseBefore(at('2026-11-02T12:00:00Z')))).toBe('2026-10-30T20:15:00.000Z');
    });

    it('skips holidays and uses early closes', () => {
        // MLK Day 2026 → Fri Jan 16 close.
        expect(iso(settledCloseBefore(at('2026-01-19T17:00:00Z')))).toBe('2026-01-16T21:15:00.000Z');
        // Thanksgiving weekend → Fri Nov 27 13:00 EST close.
        expect(iso(settledCloseBefore(at('2026-11-28T17:00:00Z')))).toBe('2026-11-27T18:15:00.000Z');
        // Christmas 2026 → Thu Dec 24 13:00 EST close.
        expect(iso(settledCloseBefore(at('2026-12-25T17:00:00Z')))).toBe('2026-12-24T18:15:00.000Z');
    });
});
