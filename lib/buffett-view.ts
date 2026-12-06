/**
 * Presentation helpers for the Market Regime "Buffett lens". The engine computes
 * the crowd mood, valuation and stance; this only turns its JSON into what the
 * page shows, so the view stays a thin renderer and the wording is testable.
 */

import type { CrowdMood, MarketRegime, SignalState } from '@/lib/actions/regime.actions';

/** Plain relabel for an older engine response that predates `crowdMood`. */
const MOOD_FROM_VERDICT: Record<MarketRegime['verdict'], CrowdMood> = {
    Stress: 'Extreme Fear',
    'Risk-Off': 'Fear',
    Neutral: 'Neutral',
    'Risk-On': 'Greed',
};

export function crowdMoodOf(regime: Pick<MarketRegime, 'verdict' | 'crowdMood'>): CrowdMood {
    return regime.crowdMood ?? MOOD_FROM_VERDICT[regime.verdict] ?? 'Neutral';
}

const CROWD_LINE: Record<CrowdMood, string> = {
    'Extreme Fear': 'The crowd is very fearful',
    Fear: 'The crowd is fearful',
    Neutral: 'The crowd is neither fearful nor greedy',
    Greed: 'The crowd is greedy',
    'Extreme Greed': 'The crowd is very greedy',
};

export function crowdLine(mood: CrowdMood): string {
    return CROWD_LINE[mood];
}

/** A signal's state, read as what it says about the crowd (not as advice). */
export const SIGNAL_MOOD_LABEL: Record<SignalState, string> = { on: 'Greedy', neutral: 'Neutral', off: 'Fearful' };

export interface BuffettCard {
    eyebrow: string;
    label: string;
    headline: string;
    oneLine: string;
    more: string[];
    chips: { title: string; value: string; numbers: { label: string; display: string; source: string }[] }[];
    asOf: string;
}

/** The top card's content, or null when the engine sent no Buffett reading
 *  (older engine, or too little valuation data) — the page then shows only the
 *  crowd-mood card. */
export function buffettCard(regime: MarketRegime): BuffettCard | null {
    const b = regime.buffett;
    if (!b || !b.headline) return null;
    const [oneLine = '', ...more] = b.reasoning ?? [];
    const numbers = (regime.valuation?.metrics ?? []).map((m) => ({ label: m.label, display: m.display, source: `${m.source} · as of ${m.asOf}` }));
    return {
        eyebrow: 'The Buffett reading',
        label: b.label,
        headline: b.headline,
        oneLine,
        more,
        chips: [
            {
                title: 'Crowd mood',
                value: b.mood,
                numbers: [{ label: 'Signals score', display: `${regime.score}/100`, source: `Regime signals · as of ${regime.asOf}` }],
            },
            { title: 'Valuation', value: b.valuation, numbers },
        ],
        asOf: b.asOf,
    };
}
