/**
 * Feedcast Stocks cron Worker — fires a Cloudflare Cron Trigger and
 * forwards to the main app Worker's cron endpoints.
 *
 * Why a separate Worker instead of extending the main OpenNext worker:
 * the OpenNext-generated `.open-next/worker.js` is regenerated on every
 * build, so a `scheduled()` handler injected there would be lost. Keep
 * cron logic isolated; the main app Worker stays untouched.
 *
 * Fresh data is only fetched while US stock markets are open. Three
 * schedules (see wrangler.jsonc), dispatched on `event.cron`, all limited to
 * 13–20 UTC Mon–Fri so they span the session under both EST and EDT:
 *   - every 10 minutes at :00, :10, … → POST /api/cron/warm-stocks (stock-page cache warm-up)
 *   - every 10 minutes at :05, :15, … → POST /api/cron/check-alerts (price alerts)
 *   - once at 21:15 UTC (16:15 EST / 17:15 EDT) → both, once, with closing prices
 * The alert check is offset 5 minutes from the warm job so the two never fire
 * together — and so the cron strings stay distinct, since dispatch is on
 * `event.cron`.
 *
 * Before calling anything, the tick is checked against the real NYSE session
 * in New York time (lib/market-hours.ts: holidays, 13:00 early closes, DST).
 * In-session ticks outside 09:30–close ET do nothing but log one line. The
 * post-close cron fires once per weekday, so it runs at most once per trading
 * day; it also drives the daily page-view retention prune
 * (lib/analytics/retention.ts), so on a non-trading weekday it still calls
 * check-alerts with `?prune=only` — prune only, no market fetches. Every call
 * sends the CRON_SECRET as Bearer auth.
 */

import { isAfterCloseOnTradingDay, isMarketOpen } from '../lib/market-hours';
import { retentionQuery } from '../lib/analytics/retention';

interface Env {
  /** Main app worker URL, e.g. https://stocks.feedcast.news */
  APP_URL: string;
  /** Shared secret enforced by the /api/cron/* routes. */
  CRON_SECRET: string;
}

const WARM_CRON = '*/10 13-20 * * 1-5';
const ALERTS_CRON = '5-59/10 13-20 * * 1-5';
const POST_CLOSE_CRON = '15 21 * * 1-5';

const WARM_PATH = '/api/cron/warm-stocks';
const ALERTS_PATH = '/api/cron/check-alerts';

async function post(env: Env, path: string, cron: string): Promise<void> {
  const start = Date.now();
  try {
    const res = await fetch(`${env.APP_URL}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
    });
    console.log(`[cron] ${cron} → ${path} ${res.status} ${Date.now() - start}ms`);
  } catch (err) {
    console.error(`[cron] ${cron} → ${path} FAILED:`, err);
  }
}

/** Which endpoints a tick should call at `now` — empty when the market is shut
 * (the post-close tick always prunes). */
function pathsFor(cron: string, now: Date): string[] | null {
  if (cron === WARM_CRON) return isMarketOpen(now) ? [WARM_PATH] : [];
  if (cron === ALERTS_CRON) return isMarketOpen(now) ? [ALERTS_PATH] : [];
  if (cron === POST_CLOSE_CRON) {
    // The retention prune isn't market data — it runs every weekday.
    return isAfterCloseOnTradingDay(now)
      ? [ALERTS_PATH + retentionQuery(true), WARM_PATH]
      : [ALERTS_PATH + retentionQuery(false)];
  }
  return null;
}

export default {
  async scheduled(event: ScheduledEvent, env: Env): Promise<void> {
    const now = new Date(event.scheduledTime);
    const paths = pathsFor(event.cron, now);
    if (paths === null) {
      console.error(`[cron] unknown schedule ${event.cron}`);
      return;
    }
    if (paths.length === 0) {
      console.log(`[cron] ${event.cron} skipped — US market closed at ${now.toISOString()}`);
      return;
    }
    // Sequential: the post-close alerts run doesn't compete with the warm-up.
    for (const path of paths) await post(env, path, event.cron);
  },

  // Required so the deploy doesn't fail with "Worker has no handler" —
  // this Worker is never exposed via HTTPS, so it just 404s.
  async fetch(): Promise<Response> {
    return new Response('cron worker — no http surface', { status: 404 });
  },
};
