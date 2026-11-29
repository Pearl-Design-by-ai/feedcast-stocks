import { describe, expect, it } from 'vitest';
import {
    alertsCsv,
    buildJsonExport,
    csvCell,
    EXPORT_TABLES,
    exportFilename,
    parseExportFormat,
    watchlistCsv,
} from './data-export';

describe('parseExportFormat', () => {
    it('defaults to json and rejects unknown formats', () => {
        expect(parseExportFormat(null)).toBe('json');
        expect(parseExportFormat('json')).toBe('json');
        expect(parseExportFormat('alerts-csv')).toBe('alerts-csv');
        expect(parseExportFormat('watchlist-csv')).toBe('watchlist-csv');
        expect(parseExportFormat('xml')).toBeNull();
    });
});

describe('csvCell', () => {
    it('quotes commas, quotes and newlines', () => {
        expect(csvCell('a,b')).toBe('"a,b"');
        expect(csvCell('say "hi"')).toBe('"say ""hi"""');
        expect(csvCell('x\ny')).toBe('"x\ny"');
        expect(csvCell(null)).toBe('');
        expect(csvCell(12.5)).toBe('12.5');
        expect(csvCell(false)).toBe('false');
    });

    it('neutralises formula-looking text but not numbers', () => {
        expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
        expect(csvCell('@SUM')).toBe("'@SUM");
        expect(csvCell(-3)).toBe('-3');
    });
});

describe('watchlistCsv', () => {
    it('writes group, symbol, added_at, company per entry', () => {
        const csv = watchlistCsv(
            [{ id: 1, name: 'Tech, big' }, { id: 2, name: 'Energy' }],
            [
                { group_id: 1, symbol: 'AAPL', added_at: '2026-01-02T00:00:00Z', company: 'Apple Inc' },
                { group_id: 2, symbol: 'XOM', added_at: '2026-02-03T00:00:00Z', company: 'Exxon Mobil' },
            ],
        );
        expect(csv).toBe(
            'group,symbol,added_at,company\r\n' +
                '"Tech, big",AAPL,2026-01-02T00:00:00Z,Apple Inc\r\n' +
                'Energy,XOM,2026-02-03T00:00:00Z,Exxon Mobil\r\n',
        );
    });
});

describe('alertsCsv', () => {
    it('writes the alert columns in a fixed order', () => {
        const csv = alertsCsv([
            { id: 9, user_id: 'u', symbol: 'NVDA', name: 'Nvidia', condition: 'ABOVE', target_price: 200, active: true, triggered: false, created_at: 'c', expires_at: 'e', notified_at: null },
        ]);
        expect(csv.split('\r\n')[0]).toBe('symbol,name,condition,target_price,active,triggered,created_at,expires_at,notified_at');
        expect(csv.split('\r\n')[1]).toBe('NVDA,Nvidia,ABOVE,200,true,false,c,e,');
    });
});

describe('buildJsonExport', () => {
    it('includes every Markets table and only the Markets appearance keys', () => {
        const tables = Object.fromEntries(EXPORT_TABLES.map((t) => [t, [{ t }]])) as never;
        const out = buildJsonExport({
            now: new Date('2026-12-01T10:00:00Z'),
            user: { id: 'u1', email: 'm@example.com' },
            tables,
            readingPreferences: { accentColor: 'gold', theme: 'dark', fontSize: 18, newsTopics: ['x'] },
        });
        expect(Object.keys(out.tables).sort()).toEqual([...EXPORT_TABLES].sort());
        expect(out.appearance).toEqual({ accentColor: 'gold', theme: 'dark' });
        expect(out.exported_at).toBe('2026-12-01T10:00:00.000Z');
        expect(out.user).toEqual({ id: 'u1', email: 'm@example.com' });
        expect(JSON.stringify(out)).not.toContain('private_portfolio');
    });
});

describe('exportFilename', () => {
    it('dates the file', () => {
        const now = new Date('2026-12-01T10:00:00Z');
        expect(exportFilename('json', now)).toBe('feedcast-markets-data-2026-12-01.json');
        expect(exportFilename('alerts-csv', now)).toBe('feedcast-markets-alerts-2026-12-01.csv');
    });
});
