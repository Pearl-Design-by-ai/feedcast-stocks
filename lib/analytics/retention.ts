/**
 * markets_page_views retention: rows older than RETENTION_DAYS are deleted by
 * /api/cron/check-alerts once per weekday, on the cron worker's 21:15 UTC
 * post-close tick (the only tick outside market hours). That tick passes
 * `?prune=1` after a trading day — alerts run, then the prune — or
 * `?prune=only` on a non-trading weekday (holiday), which prunes without
 * touching market data. Weekends skip, so the longest gap is Fri → Mon.
 */

export const RETENTION_DAYS = 400;

export const PRUNE_PARAM = 'prune';

/** Query string the post-close tick appends to the check-alerts path. */
export function retentionQuery(tradingDay: boolean): string {
    return `?${PRUNE_PARAM}=${tradingDay ? '1' : 'only'}`;
}

export function isRetentionDue(params: URLSearchParams): boolean {
    const v = params.get(PRUNE_PARAM);
    return v === '1' || v === 'only';
}

/** True when the call should prune and skip all market-data work. */
export function isPruneOnly(params: URLSearchParams): boolean {
    return params.get(PRUNE_PARAM) === 'only';
}

export function retentionCutoff(now: Date): string {
    return new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}
