import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
    alertsCsv,
    buildJsonExport,
    EXPORT_TABLES,
    exportFilename,
    parseExportFormat,
    watchlistCsv,
    type ExportTable,
} from '@/lib/data-export';
import { isExportWindowOpen, marketsNow } from '@/lib/retirement';

/**
 * GET /api/export — "Download my data" for the Markets retirement.
 *
 *   ?format=json (default) → everything, one JSON file
 *   ?format=watchlist-csv   → group, symbol, added_at, company
 *   ?format=alerts-csv      → price alerts
 *
 * Reads ONLY with the member's own session client, so RLS
 * (`auth.uid() = user_id`) scopes every row to them — never the service key.
 * 401 when signed out; 410 once the post-closure grace window has ended
 * (middleware.ts enforces the same for non-owners).
 */

export const dynamic = 'force-dynamic';

const PRIVATE = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' };

const ORDER: Record<ExportTable, string> = {
    stock_watchlist_groups: 'position',
    stock_watchlist: 'added_at',
    stock_alerts: 'created_at',
    markets_dashboard_layouts: 'updated_at',
};

const PAGE = 1000;

/** All of the member's rows in `table`, paging past PostgREST's row cap. */
async function readAll(supabase: SupabaseClient, table: ExportTable, userId: string) {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
            .from(table)
            .select('*')
            .eq('user_id', userId)
            .order(ORDER[table], { ascending: true })
            .range(from, from + PAGE - 1);
        if (error) throw new Error(`${table}: ${error.message}`);
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE) return rows;
    }
}

export async function GET(request: NextRequest) {
    const now = marketsNow();
    if (!isExportWindowOpen(now)) {
        return NextResponse.json({ error: 'The data export has ended.' }, { status: 410, headers: PRIVATE });
    }
    const format = parseExportFormat(request.nextUrl.searchParams.get('format'));
    if (!format) {
        return NextResponse.json({ error: 'Unknown format' }, { status: 400, headers: PRIVATE });
    }

    const supabase = await getSupabaseServerClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
        return NextResponse.json({ error: 'Sign in to download your data.' }, { status: 401, headers: PRIVATE });
    }

    try {
        const filename = exportFilename(format, now);
        const download = { ...PRIVATE, 'content-disposition': `attachment; filename="${filename}"` };

        if (format === 'alerts-csv') {
            const alerts = await readAll(supabase, 'stock_alerts', user.id);
            return new NextResponse(alertsCsv(alerts), {
                headers: { ...download, 'content-type': 'text/csv; charset=utf-8' },
            });
        }
        if (format === 'watchlist-csv') {
            const [groups, items] = await Promise.all([
                readAll(supabase, 'stock_watchlist_groups', user.id),
                readAll(supabase, 'stock_watchlist', user.id),
            ]);
            return new NextResponse(watchlistCsv(groups, items), {
                headers: { ...download, 'content-type': 'text/csv; charset=utf-8' },
            });
        }

        const [lists, prefs] = await Promise.all([
            Promise.all(EXPORT_TABLES.map((t) => readAll(supabase, t, user.id))),
            supabase.from('user_preferences').select('reading_preferences').eq('id', user.id).maybeSingle(),
        ]);
        const tables = Object.fromEntries(EXPORT_TABLES.map((t, i) => [t, lists[i]])) as Record<
            ExportTable,
            Record<string, unknown>[]
        >;
        const body = buildJsonExport({
            now,
            user: { id: user.id, email: user.email },
            tables,
            readingPreferences: (prefs.data?.reading_preferences as Record<string, unknown> | null) ?? null,
        });
        return new NextResponse(JSON.stringify(body, null, 2), {
            headers: { ...download, 'content-type': 'application/json; charset=utf-8' },
        });
    } catch (error) {
        console.error('export error:', error);
        return NextResponse.json({ error: 'Export failed — please try again.' }, { status: 500, headers: PRIVATE });
    }
}
