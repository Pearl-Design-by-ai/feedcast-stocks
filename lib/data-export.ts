/**
 * "Download my data" — shapes a member's own Markets rows into the export
 * files. Pure (no Supabase / Next imports) so it is unit-tested directly; the
 * reads happen in app/api/export/route.ts with the member's session client.
 */

type Row = Record<string, unknown>;

/** Every user-keyed table Markets writes (all RLS `auth.uid() = user_id`). */
export const EXPORT_TABLES = [
    'stock_watchlist_groups',
    'stock_watchlist',
    'stock_alerts',
    'markets_dashboard_layouts',
] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

/**
 * The appearance keys Markets reads/writes in the shared
 * `user_preferences.reading_preferences` (see lib/appearance.ts). Only these
 * are exported — the rest of that row belongs to the main Feedcast app.
 */
export const APPEARANCE_KEYS = ['accentColor', 'theme', 'darkBackground', 'lightBackground'] as const;

export type ExportFormat = 'json' | 'watchlist-csv' | 'alerts-csv';

export function parseExportFormat(raw: string | null): ExportFormat | null {
    if (raw === null || raw === '' || raw === 'json') return 'json';
    if (raw === 'watchlist-csv' || raw === 'alerts-csv') return raw;
    return null;
}

export interface MarketsExport {
    service: 'FeedCast Markets';
    exported_at: string;
    user: { id: string; email: string | null };
    appearance: Record<string, unknown>;
    tables: Record<ExportTable, Row[]>;
    notes: string[];
}

export function buildJsonExport(input: {
    now: Date;
    user: { id: string; email?: string | null };
    tables: Record<ExportTable, Row[]>;
    readingPreferences: Row | null;
}): MarketsExport {
    const prefs = input.readingPreferences ?? {};
    const appearance: Record<string, unknown> = {};
    for (const k of APPEARANCE_KEYS) if (k in prefs) appearance[k] = prefs[k];
    return {
        service: 'FeedCast Markets',
        exported_at: input.now.toISOString(),
        user: { id: input.user.id, email: input.user.email ?? null },
        appearance,
        tables: input.tables,
        notes: [
            'Your own FeedCast Markets data: watchlist groups, watchlist symbols, price alerts and your dashboard layout.',
            'appearance holds the theme/accent picks Markets shares with www.feedcast.news.',
            'Portfolio Lab baskets live only in your browser; the "Download my data" button adds them as browser_saved when present.',
        ],
    };
}

/** Quote a CSV cell; neutralise spreadsheet formulas in user-typed text. */
export function csvCell(value: unknown): string {
    if (value === null || value === undefined) return '';
    let s = typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
    return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** group, symbol, added_at (+ company) — one line per watchlist entry. */
export function watchlistCsv(groups: Row[], items: Row[]): string {
    const names = new Map(groups.map((g) => [g.id, g.name]));
    const rows = items.map((it) => [
        names.get(it.group_id) ?? '',
        it.symbol,
        it.added_at,
        it.company,
    ]);
    return toCsv(['group', 'symbol', 'added_at', 'company'], rows);
}

const ALERT_COLUMNS = [
    'symbol',
    'name',
    'condition',
    'target_price',
    'active',
    'triggered',
    'created_at',
    'expires_at',
    'notified_at',
] as const;

export function alertsCsv(alerts: Row[]): string {
    return toCsv([...ALERT_COLUMNS], alerts.map((a) => ALERT_COLUMNS.map((c) => a[c])));
}

export function exportFilename(format: ExportFormat, now: Date): string {
    const day = now.toISOString().slice(0, 10);
    if (format === 'watchlist-csv') return `feedcast-markets-watchlists-${day}.csv`;
    if (format === 'alerts-csv') return `feedcast-markets-alerts-${day}.csv`;
    return `feedcast-markets-data-${day}.json`;
}
