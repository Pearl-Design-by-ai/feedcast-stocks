import { describe, expect, it } from 'vitest';
import type { BuffettStanceKey, CrowdMood, MarketRegime, ValuationLevel } from '@/lib/actions/regime.actions';
import { buffettCard, crowdLine, crowdMoodOf, SIGNAL_MOOD_LABEL } from './buffett-view';

// Synthetic fixtures only — the stance itself is computed (and matrix-tested)
// in the engine; here we check the page renders whatever stance it is sent.
const BASE: MarketRegime = {
    verdict: 'Risk-Off',
    score: 29,
    signals: [{ label: 'Trend', state: 'off', detail: 'below average' }],
    narrative: 'Synthetic narrative.',
    asOf: '2026-01-02',
};

function withStance(stance: BuffettStanceKey, headline: string, mood: CrowdMood, valuation: ValuationLevel): MarketRegime {
    return {
        ...BASE,
        crowdMood: mood,
        valuation: {
            level: valuation,
            basis: 'forward-pe',
            metrics: [
                { key: 'forward-pe', label: 'Forward P/E', value: 18, display: '18.0×', source: 'synthetic', asOf: '2026-01-02' },
                { key: 'earnings-yield-gap', label: 'Earnings yield − 10Y', value: 1, display: '+1.00 pts', source: 'synthetic', asOf: '2026-01-02' },
            ],
            coverage: { names: 200, universe: 231 },
            asOf: '2026-01-02',
        },
        buffett: {
            stance,
            label: `label-${stance}`,
            headline,
            reasoning: [`first-${stance}`, `second-${stance}`, `third-${stance}`],
            mood,
            valuation,
            asOf: '2026-01-02',
        },
    };
}

const CASES: [BuffettStanceKey, string, CrowdMood, ValuationLevel][] = [
    ['be-greedy', 'Be greedy when others are fearful', 'Fear', 'Fair'],
    ['patient-buyer', 'Cheaper is not the same as cheap', 'Extreme Fear', 'Expensive'],
    ['stay-the-course', 'Stay the course', 'Neutral', 'Very expensive'],
    ['be-fearful', 'Be fearful when others are greedy', 'Extreme Greed', 'Very expensive'],
    ['hold-and-add', 'Hold, and keep adding modestly', 'Greed', 'Cheap'],
];

describe('buffettCard', () => {
    it.each(CASES)('renders the %s stance', (stance, headline, mood, valuation) => {
        const card = buffettCard(withStance(stance, headline, mood, valuation));
        expect(card).not.toBeNull();
        expect(card!.headline).toBe(headline);
        expect(card!.label).toBe(`label-${stance}`);
        expect(card!.oneLine).toBe(`first-${stance}`);
        expect(card!.more).toEqual([`second-${stance}`, `third-${stance}`]);
        expect(card!.chips.map((c) => [c.title, c.value])).toEqual([
            ['Crowd mood', mood],
            ['Valuation', valuation],
        ]);
        expect(card!.chips[0].numbers[0].display).toBe('29/100');
        expect(card!.chips[1].numbers.map((n) => n.display)).toEqual(['18.0×', '+1.00 pts']);
        expect(card!.chips[1].numbers[0].source).toContain('as of 2026-01-02');
    });

    it('returns null for an older engine response without a Buffett reading', () => {
        expect(buffettCard(BASE)).toBeNull();
        expect(buffettCard({ ...BASE, buffett: null, valuation: null })).toBeNull();
    });

    it('tolerates a reading with no valuation numbers', () => {
        const r = withStance('stay-the-course', 'Stay the course', 'Neutral', 'Fair');
        const card = buffettCard({ ...r, valuation: null });
        expect(card!.chips[1].numbers).toEqual([]);
    });
});

describe('crowd mood wording', () => {
    it('falls back to a relabel of the verdict when crowdMood is missing', () => {
        expect(crowdMoodOf({ verdict: 'Stress' })).toBe('Extreme Fear');
        expect(crowdMoodOf({ verdict: 'Risk-Off' })).toBe('Fear');
        expect(crowdMoodOf({ verdict: 'Neutral' })).toBe('Neutral');
        expect(crowdMoodOf({ verdict: 'Risk-On' })).toBe('Greed');
        expect(crowdMoodOf({ verdict: 'Risk-On', crowdMood: 'Extreme Greed' })).toBe('Extreme Greed');
    });

    it('reads Risk-Off as the crowd being fearful, not as advice', () => {
        expect(crowdLine('Fear')).toBe('The crowd is fearful');
        expect(SIGNAL_MOOD_LABEL.off).toBe('Fearful');
        expect(SIGNAL_MOOD_LABEL.on).toBe('Greedy');
    });
});
