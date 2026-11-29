import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getCookieOptions, SESSION_STORAGE_KEY } from '@/lib/supabase/cookie-storage';
import { CLOSED_PATH, isMarketsClosed, marketsAccess, marketsNow } from '@/lib/retirement';

/**
 * Markets retirement gate (see lib/retirement.ts). Before MARKETS_CLOSES_AT
 * this is a no-op. After it, only the power user gets the app; everyone else
 * gets the closed page (pages), or 410 Gone (API routes, server actions,
 * files). Cron routes, health checks and — during the 30-day grace window —
 * the data export stay reachable.
 *
 * Deliberately `middleware.ts` (edge runtime) rather than Next 16's `proxy.ts`:
 * OpenNext's Cloudflare adapter fully supports edge middleware, while its
 * Node.js middleware (which `proxy.ts` requires) is experimental.
 * `middleware/index.ts` is a separate, inert SSO-refresh sketch.
 */

function gone(): NextResponse {
    return NextResponse.json(
        { error: 'FeedCast Markets has closed.' },
        { status: 410, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
    );
}

export async function middleware(request: NextRequest) {
    const now = marketsNow();
    if (!isMarketsClosed(now)) return NextResponse.next();

    const { pathname } = request.nextUrl;
    const isServerAction = request.method === 'POST' && request.headers.has('next-action');

    // Cookies Supabase wants to set (a refreshed session) — copied onto
    // whatever response we return so a rotated refresh token is never lost.
    const pending: { name: string; value: string; options: Parameters<NextResponse['cookies']['set']>[2] }[] = [];

    let email: string | null = null;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const hasSessionCookie = request.cookies.getAll().some((c) => c.name.startsWith(SESSION_STORAGE_KEY));
    if (url && anonKey && hasSessionCookie) {
        const supabase = createServerClient(url, anonKey, {
            cookieOptions: getCookieOptions(request.headers.get('host')),
            auth: { storageKey: SESSION_STORAGE_KEY },
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    for (const c of cookiesToSet) {
                        request.cookies.set(c.name, c.value);
                        pending.push(c);
                    }
                },
            },
        });
        try {
            // Verified against Supabase Auth — a forged cookie can't pass as the owner.
            const { data } = await supabase.auth.getUser();
            email = data.user?.email ?? null;
        } catch {
            // Auth unreachable — treat as signed out (fails closed for the app).
        }
    }

    const access = marketsAccess({ now, pathname, email, isServerAction });

    let response: NextResponse;
    if (access === 'allow') {
        response = NextResponse.next({ request });
    } else if (access === 'gone') {
        response = gone();
    } else {
        response = NextResponse.rewrite(new URL(CLOSED_PATH, request.url), { request });
        response.headers.set('x-robots-tag', 'noindex');
        response.headers.set('cache-control', 'private, no-store');
    }
    for (const { name, value, options } of pending) response.cookies.set(name, value, options);
    return response;
}

export const config = {
    matcher: [
        // Everything except Next internals and static assets (those are
        // served before the Worker in production anyway).
        '/((?!_next/static|_next/image|favicon.ico|assets/).*)',
    ],
};
