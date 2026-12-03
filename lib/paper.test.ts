import { describe, expect, it } from 'vitest';
import { contrast, PAPER, paperThemeCss, paperVarMap } from './paper';

const TEXT = ['ink', 'ink2', 'ink3', 'muted', 'muted2', 'faint', 'accent', 'accentHover', 'up', 'down', 'caution'] as const;

describe('paper palette', () => {
    it('pins the brief values: Lavender paper, ink, hairline, Denim', () => {
        expect(PAPER.day.paper).toBe('#F2F2FE');
        expect(PAPER.day.ink).toBe('#1B1714');
        expect(PAPER.day.hair).toBe('#828084');
        expect(PAPER.day.accent).toBe('#3F6A94');
        expect(PAPER.night.paper).toBe('#1F1916');
        expect(PAPER.night.ink).toBe('#F6E4D4');
    });

    for (const edition of ['day', 'night'] as const) {
        const p = PAPER[edition];
        it(`${edition}: every text colour passes WCAG AA (4.5:1) on paper and paper2`, () => {
            for (const k of TEXT) {
                expect(contrast(p[k], p.paper), `${k} on paper`).toBeGreaterThanOrEqual(4.5);
                expect(contrast(p[k], p.paper2), `${k} on paper2`).toBeGreaterThanOrEqual(4.5);
            }
        });
        it(`${edition}: on-accent text passes AA on the accent; hairlines are visible (≥ 1.4:1)`, () => {
            expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(p.hairSoft, p.paper)).toBeGreaterThanOrEqual(1.4);
            expect(contrast(p.hair, p.paper)).toBeGreaterThanOrEqual(2);
        });
    }
});

describe('paperThemeCss', () => {
    it('emits day, night, or day + a prefers-color-scheme night override', () => {
        expect(paperThemeCss('light')).toContain('--surface-900:#F2F2FE;');
        expect(paperThemeCss('light')).not.toContain('@media');
        expect(paperThemeCss('dark')).toContain('--surface-900:#1F1916;');
        const auto = paperThemeCss('auto');
        expect(auto.indexOf('#F2F2FE')).toBeLessThan(auto.indexOf('@media (prefers-color-scheme: dark)'));
        expect(auto).toContain('--tv-theme:dark;');
    });

    it('uses Denim as the only accent (no gold / teal / purple left)', () => {
        const day = paperVarMap('day');
        for (const k of ['--brand', '--teal-300', '--blue-400', '--purple-400', '--violet-400', '--cyan-400', '--ring']) {
            expect(day[k], k).toBe(PAPER.day.accent);
        }
    });
});
