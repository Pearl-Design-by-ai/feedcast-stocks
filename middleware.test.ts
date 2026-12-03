import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POWER_USER_EMAILS } from '@/lib/constants';
import { SESSION_STORAGE_KEY } from '@/lib/supabase/cookie-storage';

// Supabase Auth stand-in: the token in the session cookie decides who the
// caller is; anything else (or no cookie) is signed out. Synthetic users only.
const getUser = vi.fn();
vi.mock('@supabase/ssr', () => ({
    createServerClient: (_url: string, _key: string, opts: { cookies: { getAll(): { name: string; value: string }[] } }) => ({
        auth: {
            getUser: () => getUser(opts.cookies.getAll()),
        },
    }),
}));

const { middleware } = await import('./middleware');

const OWNER = POWER_USER_EMAILS[0];
const BEFORE = '2026-12-07T05:59:59Z';
const AFTER = '2026-12-08T00:00:00Z';

function req(path: string, who: 'anon' | 'member' | 'owner' | 'forged', init: { method?: string; action?: boolean } = {}) {
    const headers = new Headers();
    if (who !== 'anon') headers.set('cookie', `${SESSION_STORAGE_KEY}=${who}`);
    if (init.action) headers.set('next-action', 'abc123');
    return new NextRequest(new URL(path, 'https://markets.feedcast.news'), { method: init.method ?? 'GET', headers });
}

/** 'next' (served), 'closed' (rewritten to /closed) or the HTTP status. */
async function outcome(r: NextRequest): Promise<string> {
    const res = await middleware(r);
    const rewrite = res.headers.get('x-middleware-rewrite');
    if (rewrite) return new URL(rewrite).pathname === '/closed' ? 'closed' : `rewrite:${rewrite}`;
    if (res.headers.get('x-middleware-next')) return 'next';
    return String(res.status);
}

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    getUser.mockImplementation(async (cookies: { name: string; value: string }[]) => {
        const v = cookies.find((c) => c.name === SESSION_STORAGE_KEY)?.value;
        if (v === 'owner') return { data: { user: { email: OWNER } } };
        if (v === 'member') return { data: { user: { email: 'member@example.com' } } };
        return { data: { user: null }, error: { message: 'invalid JWT' } };
    });
});
afterEach(() => {
    vi.unstubAllEnvs();
    getUser.mockReset();
});

describe('middleware before closure', () => {
    it('serves everyone, without asking Supabase', async () => {
        vi.stubEnv('MARKETS_FAKE_NOW', BEFORE);
        for (const who of ['anon', 'member', 'owner'] as const) {
            expect(await outcome(req('/', who))).toBe('next');
            expect(await outcome(req('/stocks/AAPL', who))).toBe('next');
            expect(await outcome(req('/api/a', who, { method: 'POST' }))).toBe('next');
        }
        expect(getUser).not.toHaveBeenCalled();
    });
});

describe('middleware after closure', () => {
    beforeEach(() => vi.stubEnv('MARKETS_FAKE_NOW', AFTER));

    it('gives the owner the full app: pages, APIs, server actions, files', async () => {
        expect(await outcome(req('/', 'owner'))).toBe('next');
        expect(await outcome(req('/bubble-detector', 'owner'))).toBe('next');
        expect(await outcome(req('/api/a', 'owner', { method: 'POST' }))).toBe('next');
        expect(await outcome(req('/watchlist', 'owner', { method: 'POST', action: true }))).toBe('next');
        expect(await outcome(req('/sitemap.xml', 'owner'))).toBe('next');
    });

    it('shows anonymous, signed-in non-owner and forged-cookie visitors the closed page', async () => {
        for (const who of ['anon', 'member', 'forged'] as const) {
            expect(await outcome(req('/', who))).toBe('closed');
            expect(await outcome(req('/stocks/AAPL', who))).toBe('closed');
            expect(await outcome(req('/appearance', who))).toBe('closed');
        }
    });

    it('answers 410 to non-owner APIs, server actions and files', async () => {
        for (const who of ['anon', 'member'] as const) {
            expect(await outcome(req('/api/a', who, { method: 'POST' }))).toBe('410');
            expect(await outcome(req('/watchlist', who, { method: 'POST', action: true }))).toBe('410');
            expect(await outcome(req('/sitemap.xml', who))).toBe('410');
        }
    });

    it('marks the closed page noindex / no-store', async () => {
        const res = await middleware(req('/', 'anon'));
        expect(res.headers.get('x-robots-tag')).toBe('noindex');
        expect(res.headers.get('cache-control')).toBe('private, no-store');
    });

    it('fails closed when Supabase Auth is unreachable', async () => {
        getUser.mockRejectedValue(new Error('network'));
        expect(await outcome(req('/', 'owner'))).toBe('closed');
    });

    it('keeps cron, health, the closed page and (in the grace window) the export reachable', async () => {
        for (const p of ['/api/cron/check-alerts', '/api/health/markets', '/closed', '/api/export']) {
            expect(await outcome(req(p, 'anon'))).toBe('next');
        }
        vi.stubEnv('MARKETS_FAKE_NOW', '2027-01-06T06:00:00Z');
        expect(await outcome(req('/api/export', 'member'))).toBe('410');
        expect(await outcome(req('/api/export', 'owner'))).toBe('next');
    });
});
