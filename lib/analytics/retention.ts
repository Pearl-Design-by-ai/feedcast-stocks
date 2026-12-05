/**
 * markets_page_views retention: rows older than RETENTION_DAYS are deleted by
 * the existing 10-minute cron (/api/cron/check-alerts) once a day, in the first
 * tick after 03:00 UTC. That cron fires at :05, :15, …, so the window is the
 * first 10 minutes of the hour (catching the 03:05 tick exactly once).
 */

export const RETENTION_DAYS = 400;

export function isRetentionDue(now: Date): boolean {
    return now.getUTCHours() === 3 && now.getUTCMinutes() < 10;
}

export function retentionCutoff(now: Date): string {
    return new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}
