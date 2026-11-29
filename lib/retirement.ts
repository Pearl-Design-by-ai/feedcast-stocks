/**
 * Markets (Beta) retirement — the single source of truth for the public
 * closure. Everything (the announcement banner, the closed page, the
 * middleware gate, the data-export window) keys off MARKETS_CLOSES_AT, so the
 * date moves with a one-line change here.
 *
 * Before closure: everyone sees the full app plus the announcement banner.
 * After closure: only the power user (isPowerUserEmail) sees the app — with no
 * banner; everyone else gets the "Markets has closed" page, and signed-in
 * members can still download their data for EXPORT_GRACE_DAYS.
 *
 * Kept free of Next/Supabase imports so middleware.ts (edge) and unit tests can
 * use it directly. All decisions take `now` as an argument — see marketsNow().
 */

import { isPowerUserEmail } from '@/lib/constants';

/** Monday 7 December 2026, 09:00 Istanbul (UTC+3) = 06:00 UTC. */
export const MARKETS_CLOSES_AT = '2026-12-07T06:00:00Z';

/** Members can still export their data for this many days after closure. */
export const EXPORT_GRACE_DAYS = 30;

export const CLOSES_AT_MS = Date.parse(MARKETS_CLOSES_AT);
export const EXPORT_UNTIL_MS = CLOSES_AT_MS + EXPORT_GRACE_DAYS * 24 * 60 * 60 * 1000;

/** Where the closed page sends people. */
export const FEEDCAST_HOME_URL = 'https://www.feedcast.news';

/** Path of the closed page and of the data export (route handler). */
export const CLOSED_PATH = '/closed';
export const EXPORT_PATH = '/api/export';

/** Session cookie (no expiry) set when a visitor closes the banner. */
export const BANNER_HIDDEN_COOKIE = 'markets_retire_banner';

/**
 * The current time for retirement decisions. `MARKETS_FAKE_NOW` (an ISO date,
 * server env only) overrides it so the post-closure experience can be checked
 * locally (`MARKETS_FAKE_NOW=2026-12-08T00:00:00Z npm start`). Never set it in
 * production.
 */
export function marketsNow(): Date {
    const fake = process.env.MARKETS_FAKE_NOW;
    if (fake) {
        const t = Date.parse(fake);
        if (!Number.isNaN(t)) return new Date(t);
    }
    return new Date();
}

export function isMarketsClosed(now: Date): boolean {
    return now.getTime() >= CLOSES_AT_MS;
}

/** The export keeps working until 30 days after closure. */
export function isExportWindowOpen(now: Date): boolean {
    return now.getTime() < EXPORT_UNTIL_MS;
}

/** The banner shows (to everyone, owner included) only until closure. */
export function showRetirementBanner(now: Date): boolean {
    return !isMarketsClosed(now);
}

/** True when this viewer may use the full app at `now`. */
export function canUseMarkets(now: Date, email: string | null | undefined): boolean {
    return !isMarketsClosed(now) || isPowerUserEmail(email);
}

export type MarketsAccess =
    /** Serve the request as usual. */
    | 'allow'
    /** Page request: show the "Markets has closed" page instead. */
    | 'closed-page'
    /** API / server action / file: answer 410 Gone. */
    | 'gone';

/** Routes that keep working for everyone after closure. */
function isAlwaysAllowed(pathname: string): boolean {
    return (
        pathname === CLOSED_PATH ||
        pathname === '/robots.txt' ||
        // Bearer-secret cron jobs (owner's warm job, alerts, valuation scan).
        pathname.startsWith('/api/cron/') ||
        pathname.startsWith('/api/health/') ||
        pathname === '/api/csp-report'
    );
}

/**
 * The central gate, as a pure function (middleware.ts supplies the inputs).
 *
 * - Before closure, or for the owner: always 'allow'.
 * - The export stays reachable until the grace window ends (the route
 *   answers 401 itself when signed out, and only ever reads the caller's rows).
 * - Otherwise API routes, server actions and files get 'gone'; pages get
 *   'closed-page'.
 */
export function marketsAccess(input: {
    now: Date;
    pathname: string;
    email: string | null | undefined;
    /** A Next.js server-action POST (carries the `Next-Action` header). */
    isServerAction?: boolean;
}): MarketsAccess {
    const { now, pathname, email, isServerAction } = input;
    if (canUseMarkets(now, email)) return 'allow';
    if (pathname === EXPORT_PATH) {
        return isExportWindowOpen(now) ? 'allow' : 'gone';
    }
    if (isServerAction) return 'gone';
    if (isAlwaysAllowed(pathname)) return 'allow';
    if (pathname.startsWith('/api/')) return 'gone';
    // sitemap.xml, opengraph images and other non-page files.
    if (/\.[a-z0-9]+$/i.test(pathname)) return 'gone';
    return 'closed-page';
}

// ── Copy ────────────────────────────────────────────────────────────────────
// Rendered on the server only (banner + closed page), so the Intl output never
// has to match a client render.

const ISTANBUL = 'Europe/Istanbul';

/** "Monday, 7 December 2026" in Istanbul time. */
export function closingDateLabel(): string {
    return new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: ISTANBUL,
    }).format(CLOSES_AT_MS);
}

function hhmm(timeZone: string): string {
    return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone,
    }).format(CLOSES_AT_MS);
}

/** "09:00 (Istanbul time / 06:00 UTC)". */
export function closingTimeLabel(): string {
    return `${hhmm(ISTANBUL)} (Istanbul time / ${hhmm('UTC')} UTC)`;
}

/** "7 December 2026" — the closed page's "closed on" date. */
export function closedOnLabel(): string {
    return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: ISTANBUL,
    }).format(CLOSES_AT_MS);
}

/** Last day the export works, e.g. "6 January 2027". */
export function exportUntilLabel(): string {
    return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: ISTANBUL,
    }).format(EXPORT_UNTIL_MS - 1);
}
