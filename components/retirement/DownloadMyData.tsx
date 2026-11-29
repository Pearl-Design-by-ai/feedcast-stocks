'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { EXPORT_PATH } from '@/lib/retirement';

/** Portfolio Lab's saved baskets (components/portfolio/PortfolioLens.tsx). */
const BROWSER_KEYS = { portfolio_lab_baskets: 'feedcast.portfolioLens.baskets.v1' } as const;

function browserSaved(): Record<string, unknown> | null {
    const out: Record<string, unknown> = {};
    for (const [name, key] of Object.entries(BROWSER_KEYS)) {
        try {
            const raw = localStorage.getItem(key);
            if (raw) out[name] = JSON.parse(raw);
        } catch {
            /* storage blocked or corrupt — skip */
        }
    }
    return Object.keys(out).length ? out : null;
}

/**
 * One-click JSON export. The link works without JS (plain download of the
 * server export); with JS it also folds in data that only lives in this
 * browser (Portfolio Lab baskets) as `browser_saved`.
 */
export default function DownloadMyData({ className, children }: { className?: string; children: ReactNode }) {
    const [busy, setBusy] = useState(false);

    async function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
        const local = browserSaved();
        if (!local) return; // nothing browser-only — let the plain link download
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const res = await fetch(EXPORT_PATH, { credentials: 'same-origin', cache: 'no-store' });
            if (res.status === 401) throw new Error('Please sign in to download your data.');
            if (!res.ok) throw new Error('Download failed — please try again.');
            const data = (await res.json()) as Record<string, unknown>;
            const name =
                /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ??
                'feedcast-markets-data.json';
            const blob = new Blob([JSON.stringify({ ...data, browser_saved: local }, null, 2)], {
                type: 'application/json',
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Download failed — please try again.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <a href={EXPORT_PATH} download onClick={onClick} aria-busy={busy} className={className}>
            {children}
        </a>
    );
}
