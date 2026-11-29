import { afterEach, describe, expect, it, vi } from 'vitest';
import { POWER_USER_EMAILS } from './constants';
import {
    canUseMarkets,
    closedOnLabel,
    closingDateLabel,
    closingTimeLabel,
    EXPORT_PATH,
    exportUntilLabel,
    isExportWindowOpen,
    isMarketsClosed,
    marketsAccess,
    marketsNow,
    MARKETS_CLOSES_AT,
    showRetirementBanner,
} from './retirement';

const BEFORE = new Date('2026-12-07T05:59:59Z');
const AT = new Date(MARKETS_CLOSES_AT);
const AFTER = new Date('2026-12-08T12:00:00Z');
const EXPORT_LAST = new Date('2027-01-06T05:59:59Z');
const EXPORT_OVER = new Date('2027-01-06T06:00:00Z');

const OWNER = POWER_USER_EMAILS[0];
const MEMBER = 'member@example.com';

describe('closure moment', () => {
    it('is Monday 7 December 2026, 09:00 Istanbul / 06:00 UTC', () => {
        expect(MARKETS_CLOSES_AT).toBe('2026-12-07T06:00:00Z');
        expect(closingDateLabel()).toBe('Monday, 7 December 2026');
        expect(closingTimeLabel()).toBe('09:00 (Istanbul time / 06:00 UTC)');
        expect(closedOnLabel()).toBe('7 December 2026');
    });

    it('flips exactly at the closing instant', () => {
        expect(isMarketsClosed(BEFORE)).toBe(false);
        expect(isMarketsClosed(AT)).toBe(true);
        expect(isMarketsClosed(AFTER)).toBe(true);
    });

    it('shows the banner only before closure', () => {
        expect(showRetirementBanner(BEFORE)).toBe(true);
        expect(showRetirementBanner(AT)).toBe(false);
    });
});

describe('export window', () => {
    it('stays open for 30 days after closure (until 2027-01-06)', () => {
        expect(isExportWindowOpen(BEFORE)).toBe(true);
        expect(isExportWindowOpen(AFTER)).toBe(true);
        expect(isExportWindowOpen(EXPORT_LAST)).toBe(true);
        expect(isExportWindowOpen(EXPORT_OVER)).toBe(false);
        expect(exportUntilLabel()).toBe('6 January 2027');
    });
});

describe('canUseMarkets', () => {
    it('lets everyone in before closure', () => {
        expect(canUseMarkets(BEFORE, null)).toBe(true);
        expect(canUseMarkets(BEFORE, MEMBER)).toBe(true);
        expect(canUseMarkets(BEFORE, OWNER)).toBe(true);
    });

    it('keeps only the owner after closure (case-insensitive)', () => {
        expect(canUseMarkets(AFTER, OWNER)).toBe(true);
        expect(canUseMarkets(AFTER, OWNER.toUpperCase())).toBe(true);
        expect(canUseMarkets(AFTER, MEMBER)).toBe(false);
        expect(canUseMarkets(AFTER, null)).toBe(false);
    });
});

describe('marketsAccess', () => {
    const page = (now: Date, email: string | null, pathname = '/') =>
        marketsAccess({ now, pathname, email });

    it('allows every page, API and action before closure', () => {
        for (const email of [null, MEMBER, OWNER]) {
            expect(page(BEFORE, email)).toBe('allow');
            expect(page(BEFORE, email, '/watchlist')).toBe('allow');
            expect(page(BEFORE, email, '/api/a')).toBe('allow');
            expect(marketsAccess({ now: BEFORE, pathname: '/stocks/AAPL', email, isServerAction: true })).toBe('allow');
        }
    });

    it('gives the owner the full app after closure', () => {
        expect(page(AFTER, OWNER)).toBe('allow');
        expect(page(AFTER, OWNER, '/admin')).toBe('allow');
        expect(page(AFTER, OWNER, '/api/a')).toBe('allow');
        expect(page(AFTER, OWNER, '/sitemap.xml')).toBe('allow');
        expect(marketsAccess({ now: AFTER, pathname: '/watchlist', email: OWNER, isServerAction: true })).toBe('allow');
        // …and the export, even after the members' window ends.
        expect(page(EXPORT_OVER, OWNER, EXPORT_PATH)).toBe('allow');
    });

    it('sends signed-in members and signed-out visitors to the closed page after closure', () => {
        for (const email of [null, MEMBER]) {
            expect(page(AFTER, email)).toBe('closed-page');
            expect(page(AFTER, email, '/stocks/AAPL')).toBe('closed-page');
            expect(page(AFTER, email, '/watchlist')).toBe('closed-page');
        }
    });

    it('answers 410 for non-owner APIs, server actions and files after closure', () => {
        for (const email of [null, MEMBER]) {
            expect(page(AFTER, email, '/api/a')).toBe('gone');
            expect(page(AFTER, email, '/sitemap.xml')).toBe('gone');
            expect(marketsAccess({ now: AFTER, pathname: '/watchlist', email, isServerAction: true })).toBe('gone');
            // A server action posted to the closed page itself is still refused.
            expect(marketsAccess({ now: AFTER, pathname: '/closed', email, isServerAction: true })).toBe('gone');
        }
    });

    it('keeps cron, health, CSP reports, robots.txt and the closed page reachable', () => {
        for (const p of ['/api/cron/warm-stocks', '/api/cron/check-alerts', '/api/health/markets', '/api/csp-report', '/robots.txt', '/closed']) {
            expect(page(AFTER, null, p)).toBe('allow');
        }
    });

    it('keeps the export reachable during the grace window only (the route 401s signed-out callers)', () => {
        expect(page(AFTER, MEMBER, EXPORT_PATH)).toBe('allow');
        expect(page(AFTER, null, EXPORT_PATH)).toBe('allow');
        expect(page(EXPORT_LAST, MEMBER, EXPORT_PATH)).toBe('allow');
        expect(page(EXPORT_OVER, MEMBER, EXPORT_PATH)).toBe('gone');
    });
});

describe('marketsNow', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('honours MARKETS_FAKE_NOW and ignores junk', () => {
        vi.stubEnv('MARKETS_FAKE_NOW', '2026-12-08T00:00:00Z');
        expect(marketsNow().toISOString()).toBe('2026-12-08T00:00:00.000Z');
        vi.stubEnv('MARKETS_FAKE_NOW', 'not-a-date');
        expect(Math.abs(marketsNow().getTime() - Date.now())).toBeLessThan(1000);
    });
});
