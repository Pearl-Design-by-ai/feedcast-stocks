/**
 * FeedCast "paper" design language for Markets — the main site's broadsheet
 * look (feedcast.news web/app/paper.css + lib/paper/theme.ts), ported as a
 * token map. Founder decision 2026-12-03: Markets becomes an owner-only power
 * tool and adopts the paper design.
 *
 * Day = the Lavender house paper #F2F2FE with plain Denim #3F6A94 (it passes
 * AA on Lavender as is — the main site's resolver leaves it unadjusted there:
 * 5.1:1 on paper, 4.5:1 on paper2). Night = the main site's night edition
 * (warm near-black paper, cream ink, light Denim).
 *
 * How it maps onto the app: the markup is written against the Tailwind gray
 * scale, which globals.css resolves to runtime vars (--surface-*, --gx-*,
 * --ink-strong, accent vars). Each edition below is one full set of those
 * vars, injected as a :root override by the (root) layout and the closed page
 * (paperThemeCss). In the paper the gray-600/700/800 vars are HAIRLINES (they
 * are mostly borders); app/paper.css re-points the few bg-gray-600/700/800 and
 * text-gray-600 utilities to the --paper-* fills/inks defined here.
 *
 * Red/green appear only where meaning needs it (price up/down); ochre only for
 * the caution band of the risk gauges. Every other accent is Denim or ink.
 * lib/paper.test.ts checks every text colour against WCAG AA on its papers.
 */

export type PaperEdition = 'day' | 'night';

/** The named palette (report / tests); the var maps below are built from it. */
export const PAPER = {
    day: {
        paper: '#F2F2FE',
        paper2: '#E5E5F0',
        paper3: '#DADAE8',
        paper4: '#CDCDDC',
        ink: '#1B1714',
        ink2: '#2E2824',
        ink3: '#3D3530',
        muted: '#4B3F37',
        muted2: '#5B555E',
        faint: '#67616B',
        hair: '#828084',
        hairSoft: '#B3B1BA',
        hairStrong: '#5F5D62',
        accent: '#3F6A94',
        accentHover: '#365A7E',
        accentDeep: '#2E4D6B',
        onAccent: '#FFFFFF',
        up: '#1A6B37',
        down: '#A3231B',
        caution: '#7F4E00',
    },
    night: {
        paper: '#1F1916',
        paper2: '#2A221E',
        paper3: '#332A25',
        paper4: '#3D332D',
        ink: '#F6E4D4',
        ink2: '#EEDCCB',
        ink3: '#E2CFBF',
        muted: '#CDB9A9',
        muted2: '#B8A595',
        faint: '#A6948A',
        // rgb(246 228 212 / 0.26) on the night paper, flattened (borders need a solid colour).
        hair: '#5A504A',
        hairSoft: '#433934',
        hairStrong: '#7A6E66',
        accent: '#8DAECE',
        accentHover: '#9EBAD5',
        accentDeep: '#B5CBE0',
        onAccent: '#1F1916',
        up: '#7DC892',
        down: '#F0897E',
        caution: '#D9A55B',
    },
} as const;

type Palette = (typeof PAPER)[PaperEdition];

/** Every runtime var globals.css reads, for one edition. */
export function paperVarMap(edition: PaperEdition): Record<string, string> {
    const p: Palette = PAPER[edition];
    return {
        // Page + the gray scale (600/700/800 = hairlines, see header comment).
        '--surface-900': p.paper,
        '--surface-800': p.hair,
        '--surface-700': p.hairSoft,
        '--surface-600': p.hairStrong,
        '--gx-950': p.paper,
        '--gx-50': p.ink,
        '--gx-100': p.ink,
        '--gx-200': p.ink2,
        '--gx-300': p.ink3,
        '--gx-400': p.muted,
        '--gx-500': p.muted2,
        '--ink-strong': p.ink,
        '--tv-theme': edition === 'day' ? 'light' : 'dark',
        // Paper fills + inks for app/paper.css.
        '--paper': p.paper,
        '--paper-2': p.paper2,
        '--paper-3': p.paper3,
        '--paper-4': p.paper4,
        '--paper-ink': p.ink,
        '--paper-muted': p.muted,
        '--paper-faint': p.faint,
        '--paper-hair': p.hair,
        // The one accent: Denim.
        '--brand': p.accent,
        '--brand-hover': p.accentHover,
        '--on-brand': p.onAccent,
        '--teal-300': p.accent,
        '--teal-200': p.accentHover,
        '--teal-100': p.accentDeep,
        '--tag': p.accent,
        '--blue-300': p.accent, '--blue-400': p.accent, '--blue-500': p.accentHover, '--blue-600': p.accentHover,
        '--sky-400': p.accent, '--sky-500': p.accentHover,
        '--indigo-300': p.accent, '--indigo-400': p.accentHover,
        '--violet-400': p.accent, '--violet-500': p.accentHover,
        '--purple-400': p.accent, '--purple-500': p.accentHover,
        '--cyan-400': p.accent, '--pink-400': p.accent, '--fuchsia-400': p.accent,
        // Caution (risk bands, alert gold) — one ochre, AA on paper.
        '--caution': p.caution,
        '--yellow-400': p.caution, '--yellow-500': p.caution,
        '--orange-400': p.caution, '--orange-500': p.caution,
        '--amber-300': p.caution, '--amber-500': p.caution,
        // Meaning only: price up / down (and the delayed-data warning).
        '--up': p.up, '--up-bg': p.up,
        '--down': p.down, '--down-bg': p.down,
        '--warn': p.down,
        // shadcn/ui tokens (dialogs, popovers, menus, inputs).
        '--background': p.paper,
        '--foreground': p.ink,
        '--card': p.paper,
        '--card-foreground': p.ink,
        '--popover': p.paper,
        '--popover-foreground': p.ink,
        '--primary': p.ink,
        '--primary-foreground': p.paper,
        '--secondary': p.paper2,
        '--secondary-foreground': p.ink,
        '--muted': p.paper2,
        '--muted-foreground': p.muted,
        '--accent': p.paper2,
        '--accent-foreground': p.ink,
        '--destructive': p.down,
        '--border': p.hair,
        '--input': p.hair,
        '--ring': p.accent,
        '--chart-1': p.ink,
        '--chart-2': p.accent,
        '--chart-3': p.muted2,
        '--chart-4': p.up,
        '--chart-5': p.down,
    };
}

function mapToCss(map: Record<string, string>): string {
    return Object.entries(map)
        .map(([k, v]) => `${k}:${v};`)
        .join('');
}

/**
 * The `:root` override for a theme mode: 'light' = day, 'dark' = night,
 * 'auto' = day with the night edition under prefers-color-scheme: dark.
 * (The member's tone / accent picks no longer apply — Denim is the only accent.)
 */
export function paperThemeCss(mode: 'light' | 'dark' | 'auto'): string {
    const day = `:root{${mapToCss(paperVarMap('day'))}color-scheme:light;}`;
    const night = `:root{${mapToCss(paperVarMap('night'))}color-scheme:dark;}`;
    if (mode === 'light') return day;
    if (mode === 'dark') return night;
    return `${day}@media (prefers-color-scheme: dark){${night}}`;
}

// ── WCAG helpers (tests + report) ───────────────────────────────────────────

function channel(c: number): number {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
    const h = hex.replace('#', '');
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
}
