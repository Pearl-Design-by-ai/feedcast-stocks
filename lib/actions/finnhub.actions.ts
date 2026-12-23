'use server';

import { getDateRange, validateArticle, formatArticle } from '@/lib/utils';
import { POPULAR_STOCK_SYMBOLS } from '@/lib/constants';
import { getMarketKV } from '@/lib/market-cache';
import { fetchDailyClosesMap } from '@/lib/actions/returns.actions';
import { cache } from 'react';

const FINNHUB_BASE_URL = process.env.FINNHUB_BASE_URL || 'https://finnhub.io/api/v1';
// Server-only key — these actions all run server-side, so no NEXT_PUBLIC_.
const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY ?? '';

type FinnhubQuote = {
    c?: number;
    d?: number;
    dp?: number;
    h?: number; // day high
    l?: number; // day low
    o?: number; // day open
    pc?: number; // previous close
    t?: number; // quote timestamp (unix seconds)
};

type FinnhubCompanyProfile = {
    currency?: string;
    exchange?: string;
    finnhubIndustry?: string;
    logo?: string;
    marketCapitalization?: number;
    name?: string;
    ticker?: string;
};

type SearchStockCandidate = FinnhubSearchResult & {
    __exchange?: string;
};

const FINNHUB_EXCHANGE_SUFFIXES = new Set([
    'AS', 'AT', 'AX', 'BA', 'BK', 'BO', 'BR', 'CO', 'DE', 'F', 'HE', 'HK',
    'IL', 'IS', 'JK', 'JO', 'KL', 'KQ', 'KS', 'L', 'LS', 'MC', 'MI', 'MX',
    'NS', 'NZ', 'OL', 'PA', 'PR', 'SA', 'SI', 'SS', 'ST', 'SW', 'SZ', 'T',
    'TA', 'TO', 'TW', 'TWO', 'V', 'VI', 'WA',
]);

// Cross-isolate cache (Cloudflare KV) — see lib/market-cache.ts for why
// per-isolate Maps and fetch revalidate hints aren't enough on Workers.
// Cache keys must not embed the API token.
function stripToken(url: string): string {
    return url.replace(/([?&])token=[^&]*&?/, '$1').replace(/[?&]$/, '');
}

async function fetchJSON<T>(url: string, revalidateSeconds?: number): Promise<T> {
    const kv = revalidateSeconds ? await getMarketKV() : null;
    const kvKey = `fh:${stripToken(url)}`;
    if (kv) {
        try {
            const hit = (await kv.get(kvKey, 'json')) as T | null;
            if (hit !== null) return hit;
        } catch {
            // KV read failure — fall through to a live fetch.
        }
    }

    const options: RequestInit & { next?: { revalidate?: number } } = revalidateSeconds
        ? { cache: 'force-cache', next: { revalidate: revalidateSeconds } }
        : { cache: 'no-store' };

    const res = await fetch(url, options);
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Fetch failed ${res.status}: ${text}`);
    }
    const data = (await res.json()) as T;

    if (kv && revalidateSeconds) {
        try {
            // KV's minimum TTL is 60s; shorter-lived data (quotes) has its own path.
            await kv.put(kvKey, JSON.stringify(data), {
                expirationTtl: Math.max(60, revalidateSeconds),
            });
        } catch {
            // Cache write failure is non-fatal.
        }
    }
    return data;
}

export { fetchJSON };

function getExchangeLabel(symbol: string, exchange?: string) {
    if (exchange?.trim()) {
        return exchange.trim();
    }

    const parts = symbol.split('.');
    const suffix = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';

    if (!suffix) {
        return 'US';
    }

    return FINNHUB_EXCHANGE_SUFFIXES.has(suffix) ? suffix : 'US';
}

// ---------------------------------------------------------------------------
// In-memory quote cache (per server isolate).
//
// Finnhub quotes are ~15-20 min delayed, so a short shared TTL is invisible to
// users but collapses many concurrent watchlist polls into a single Finnhub
// call per symbol per window — keeping us well under the 60 req/min free-tier
// limit no matter how many users are polling. Cloudflare keeps Worker isolates
// warm and reuses them across requests, so this cache is shared across the
// requests an isolate serves. R2/ISR isn't relied on (it's intentionally off,
// see open-next.config.ts). The alert cron uses its own uncached fetch, so
// alert accuracy is never affected by this cache.
// ---------------------------------------------------------------------------
const QUOTE_CACHE_TTL_MS = 30_000;
const quoteCache = new Map<string, { value: FinnhubQuote; expiresAt: number }>();
const quoteInflight = new Map<string, Promise<FinnhubQuote | null>>();

function readQuoteCache(key: string): FinnhubQuote | undefined {
    const hit = quoteCache.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value;
    if (hit) quoteCache.delete(key);
    return undefined;
}

function writeQuoteCache(key: string, value: FinnhubQuote) {
    // Bound memory: sweep expired entries if the map grows unexpectedly large.
    if (quoteCache.size > 2000) {
        const now = Date.now();
        for (const [k, v] of quoteCache) {
            if (v.expiresAt <= now) quoteCache.delete(k);
        }
    }
    quoteCache.set(key, { value, expiresAt: Date.now() + QUOTE_CACHE_TTL_MS });
}

export async function getQuote(symbol: string): Promise<FinnhubQuote | null> {
    const key = symbol.toUpperCase();

    const cached = readQuoteCache(key);
    if (cached) return cached;

    // Collapse simultaneous requests for the same symbol into one fetch.
    const existing = quoteInflight.get(key);
    if (existing) return existing;

    const fetchPromise = (async () => {
        try {
            // Cross-isolate quote cache: KV can't expire under 60s, so the 30s
            // freshness window is embedded in the value and checked here.
            const kv = await getMarketKV();
            if (kv) {
                try {
                    const hit = (await kv.get(`fhq:${key}`, 'json')) as {
                        value: FinnhubQuote;
                        expiresAt: number;
                    } | null;
                    if (hit && hit.expiresAt > Date.now() && hit.value?.c) {
                        writeQuoteCache(key, hit.value);
                        return hit.value;
                    }
                } catch {
                    // KV read failure — fetch live.
                }
            }

            const token = FINNHUB_API_KEY;
            const url = `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${token}`;
            const quote = await fetchJSON<FinnhubQuote>(url, 0);
            if (quote) {
                writeQuoteCache(key, quote);
                if (kv && quote.c) {
                    try {
                        await kv.put(
                            `fhq:${key}`,
                            JSON.stringify({ value: quote, expiresAt: Date.now() + QUOTE_CACHE_TTL_MS }),
                            { expirationTtl: 120 }
                        );
                    } catch {
                        // Cache write failure is non-fatal.
                    }
                }
            }
            return quote;
        } catch (e) {
            console.error('Error fetching quote for', symbol, e);
            return null;
        } finally {
            quoteInflight.delete(key);
        }
    })();

    quoteInflight.set(key, fetchPromise);
    return fetchPromise;
}

export async function getCompanyProfile(symbol: string) {
    try {
        const token = FINNHUB_API_KEY;
        const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${token}`;
        // Cache profile for 24 hours
        return await fetchJSON<FinnhubCompanyProfile>(url, 86400);
    } catch (e) {
        console.error('Error fetching profile for', symbol, e);
        return null;
    }
}

type FinnhubMetricResponse = {
    metric?: Record<string, number | null>;
};

// Trailing P/E from the `stock/metric` endpoint. Cached for an hour to keep
// well under the Finnhub free-tier rate limit (fundamentals barely move
// intraday). Returns null when unavailable.
export async function getPeRatio(symbol: string): Promise<number | null> {
    try {
        const token = FINNHUB_API_KEY;
        if (!token) return null;
        const url = `${FINNHUB_BASE_URL}/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all&token=${token}`;
        const data = await fetchJSON<FinnhubMetricResponse>(url, 3600);
        const pe = data?.metric?.peTTM ?? data?.metric?.peBasicExclExtraTTM ?? null;
        return typeof pe === 'number' && Number.isFinite(pe) ? pe : null;
    } catch (e) {
        console.error('Error fetching P/E for', symbol, e);
        return null;
    }
}

export type WatchlistStockData = {
    symbol: string;
    /** null = quote unavailable right now — render "—", never $0.00. */
    price: number | null;
    change: number;
    changePercent: number;
    dayLow: number | null;
    dayHigh: number | null;
    prevClose: number | null;
    currency: string;
    name: string;
    industry: string | null;
    logo?: string;
    marketCap?: number;
    peRatio: number | null;
    /** EOD enrichment from 2y of daily closes (Yahoo, cached 6h). */
    w1: number | null;
    m1: number | null;
    ytd: number | null;
    /** % below the 52-week closing high (≤ 0). */
    offHigh52: number | null;
    /** Price above the 200-day average? null when history is short. */
    above200: boolean | null;
};

// EOD enrichment computed from the same daily-closes series the returns
// table uses — one extra (6h-cached) Yahoo call per symbol inside the
// existing 4-worker pool.
function computeEnrichment(
    closes: Array<{ date: string; close: number }>,
    live?: { price: number; date: string }
) {
    const empty = { w1: null, m1: null, ytd: null, offHigh52: null, above200: null } as {
        w1: number | null;
        m1: number | null;
        ytd: number | null;
        offHigh52: number | null;
        above200: boolean | null;
    };

    // Anchor every return to the SAME number shown in the Price column (the live
    // Finnhub quote) rather than Yahoo's last EOD close, so the periods and the
    // price can never disagree. The live bar is dated by the quote's own
    // timestamp — not wall-clock — so pre-market, when the "live" price already
    // IS the last session's close, it replaces that bar instead of shifting
    // every lookback by a session. Intraday it's appended as today's bar.
    const series = [...closes];
    if (live && Number.isFinite(live.price) && live.price > 0 && series.length > 0) {
        const lastBar = series[series.length - 1];
        if (live.date === lastBar.date) {
            series[series.length - 1] = { date: live.date, close: live.price };
        } else if (live.date > lastBar.date) {
            series.push({ date: live.date, close: live.price });
        }
        // live.date < lastBar.date → stale quote; keep the EOD series as-is.
    }

    const n = series.length;
    if (n < 2) return empty;
    const last = series[n - 1].close;
    const at = (back: number) => (n - 1 - back >= 0 ? series[n - 1 - back].close : undefined);
    const pctFrom = (past: number | undefined) =>
        past && past > 0 ? (last / past - 1) * 100 : null;

    const year = new Date().getFullYear();
    const firstOfYear = series.find((c) => c.date.startsWith(`${year}-`))?.close;

    const window52 = series.slice(-252);
    const high52 = Math.max(...window52.map((c) => c.close));

    let above200: boolean | null = null;
    if (n >= 200) {
        let sum = 0;
        for (let i = n - 200; i < n; i++) sum += series[i].close;
        above200 = last > sum / 200;
    }

    return {
        w1: pctFrom(at(5)),
        m1: pctFrom(at(21)),
        ytd: pctFrom(firstOfYear),
        offHigh52: high52 > 0 ? (last / high52 - 1) * 100 : null,
        above200,
    };
}

// Run an async map with a bounded number of workers, so we never fire a big
// simultaneous burst of Finnhub requests (which the free tier 429s even when the
// per-minute total is fine).
async function mapWithLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let next = 0;
    async function worker() {
        while (next < items.length) {
            const idx = next++;
            results[idx] = await fn(items[idx]);
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}

export async function getWatchlistData(symbols: string[]): Promise<WatchlistStockData[]> {
    if (!symbols || symbols.length === 0) return [];

    // 2y closes for the whole list in one engine round-trip (KV-cached, Yahoo
    // fallback) instead of one Yahoo fetch per symbol per isolate — the burst
    // that used to 429 and blank the enrichment columns.
    const closesMap = await fetchDailyClosesMap(symbols).catch(
        () => new Map<string, Array<{ date: string; close: number }>>()
    );
    const closesOf = (sym: string) =>
        closesMap.get((sym.split(':').pop() ?? sym).trim().toUpperCase()) ?? [];

    // Cap to 4 symbols in flight (≤9 Finnhub calls at once) so a larger
    // watchlist can't burst past the free-tier rate limit and 429.
    return mapWithLimit(symbols, 4, async (sym) => {
        const [quote, profile, peRatio] = await Promise.all([
            getQuote(sym),
            getCompanyProfile(sym),
            getPeRatio(sym),
        ]);
        const closes = closesOf(sym);
        // Date the live bar by the quote's own timestamp so the return bases line
        // up with the displayed price in every session phase (see computeEnrichment).
        const live =
            quote?.c && quote.c > 0
                ? {
                      price: quote.c,
                      date: quote.t
                          ? new Date(quote.t * 1000).toISOString().slice(0, 10)
                          : closes[closes.length - 1]?.date ?? '',
                  }
                : undefined;

        return {
            symbol: sym,
            // A failed quote is null, not 0 — $0.00 would read as a real price.
            price: quote?.c ?? null,
            change: quote?.d ?? 0,
            changePercent: quote?.dp ?? 0,
            dayLow: quote?.l ?? null,
            dayHigh: quote?.h ?? null,
            prevClose: quote?.pc ?? null,
            currency: profile?.currency || 'USD',
            name: profile?.name || sym,
            industry: profile?.finnhubIndustry || null,
            logo: profile?.logo,
            marketCap: profile?.marketCapitalization,
            peRatio,
            ...computeEnrichment(closes, live),
        };
    });
}

// Lightweight quote-only refresh for client polling — one Finnhub call per
// symbol instead of the three `getWatchlistData` makes. Profiles and P/E
// don't change intraday, so polling only needs fresh prices.
export async function getWatchlistQuotes(
    symbols: string[]
): Promise<{ symbol: string; price: number | null; change: number; changePercent: number }[]> {
    if (!symbols || symbols.length === 0) return [];

    return Promise.all(
        symbols.map(async (sym) => {
            const quote = await getQuote(sym);
            return {
                symbol: sym,
                price: quote?.c ?? null,
                change: quote?.d ?? 0,
                changePercent: quote?.dp ?? 0,
            };
        })
    );
}


export async function getNews(symbols?: string[]): Promise<MarketNewsArticle[]> {
    try {
        const range = getDateRange(5);
        const token = FINNHUB_API_KEY;
        if (!token) {
            throw new Error('FINNHUB API key is not configured');
        }
        const cleanSymbols = (symbols || [])
            .map((s) => s?.trim().toUpperCase())
            .filter((s): s is string => Boolean(s));

        const maxArticles = 6;

        // If we have symbols, try to fetch company news per symbol and round-robin select
        if (cleanSymbols.length > 0) {
            const perSymbolArticles: Record<string, RawNewsArticle[]> = {};

            await Promise.all(
                cleanSymbols.map(async (sym) => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/company-news?symbol=${encodeURIComponent(sym)}&from=${range.from}&to=${range.to}&token=${token}`;
                        const articles = await fetchJSON<RawNewsArticle[]>(url, 300);
                        perSymbolArticles[sym] = (articles || []).filter(validateArticle);
                    } catch (e) {
                        console.error('Error fetching company news for', sym, e);
                        perSymbolArticles[sym] = [];
                    }
                })
            );

            const collected: MarketNewsArticle[] = [];
            // Round-robin up to 6 picks
            for (let round = 0; round < maxArticles; round++) {
                for (let i = 0; i < cleanSymbols.length; i++) {
                    const sym = cleanSymbols[i];
                    const list = perSymbolArticles[sym] || [];
                    if (list.length === 0) continue;
                    const article = list.shift();
                    if (!article || !validateArticle(article)) continue;
                    collected.push(formatArticle(article, true, sym, round));
                    if (collected.length >= maxArticles) break;
                }
                if (collected.length >= maxArticles) break;
            }

            if (collected.length > 0) {
                // Sort by datetime desc
                collected.sort((a, b) => (b.datetime || 0) - (a.datetime || 0));
                return collected.slice(0, maxArticles);
            }
            // If none collected, fall through to general news
        }

        // General market news fallback or when no symbols provided
        const generalUrl = `${FINNHUB_BASE_URL}/news?category=general&token=${token}`;
        const general = await fetchJSON<RawNewsArticle[]>(generalUrl, 300);

        const seen = new Set<string>();
        const unique: RawNewsArticle[] = [];
        for (const art of general || []) {
            if (!validateArticle(art)) continue;
            const key = `${art.id}-${art.url}-${art.headline}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(art);
            if (unique.length >= 20) break; // cap early before final slicing
        }

        const formatted = unique.slice(0, maxArticles).map((a, idx) => formatArticle(a, false, undefined, idx));
        return formatted;
    } catch (err) {
        console.error('getNews error:', err);
        throw new Error('Failed to fetch news');
    }
}

export const searchStocks = cache(async (query?: string): Promise<StockWithWatchlistStatus[]> => {
    try {
        const token = FINNHUB_API_KEY;
        if (!token) {
            // If no token, log and return empty to avoid throwing per requirements
            console.error('Error in stock search:', new Error('FINNHUB API key is not configured'));
            return [];
        }

        const trimmed = typeof query === 'string' ? query.trim() : '';

        let results: SearchStockCandidate[] = [];

        if (!trimmed) {
            // Fetch top 10 popular symbols' profiles
            const top = POPULAR_STOCK_SYMBOLS.slice(0, 10);
            const profiles = await Promise.all(
                top.map(async (sym) => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${token}`;
                        // Revalidate every hour
                        const profile = await fetchJSON<FinnhubCompanyProfile>(url, 3600);
                        return { sym, profile } as { sym: string; profile: FinnhubCompanyProfile | null };
                    } catch (e) {
                        console.error('Error fetching profile2 for', sym, e);
                        return { sym, profile: null } as { sym: string; profile: FinnhubCompanyProfile | null };
                    }
                })
            );

            results = profiles
                .map(({ sym, profile }) => {
                    const symbol = sym.toUpperCase();
                    const name: string | undefined = profile?.name || profile?.ticker || undefined;
                    const exchange: string | undefined = profile?.exchange || undefined;
                    if (!name) return undefined;
                    const r: SearchStockCandidate = {
                        symbol,
                        description: name,
                        displaySymbol: symbol,
                        type: 'Common Stock',
                    };
                    r.__exchange = exchange;
                    return r;
                })
                .filter((x): x is SearchStockCandidate => Boolean(x));
        } else {
            const url = `${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&token=${token}`;
            const data = await fetchJSON<FinnhubSearchResponse>(url, 1800);
            results = Array.isArray(data?.result) ? data.result : [];
        }

        const mapped: StockWithWatchlistStatus[] = results
            .map((r) => {
                const upper = (r.symbol || '').toUpperCase();
                const name = r.description || upper;
                const exchangeFromProfile = r.__exchange;
                const exchange = getExchangeLabel(upper, exchangeFromProfile);
                const type = r.type || 'Stock';
                const item: StockWithWatchlistStatus = {
                    symbol: upper,
                    name,
                    exchange,
                    type,
                    isInWatchlist: false,
                };
                return item;
            })
            .slice(0, 15);

        return mapped;
    } catch (err) {
        console.error('Error in stock search:', err);
        return [];
    }
});
