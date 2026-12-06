'use server';

/**
 * Proxy shim → PRIVATE markets-engine. The market-regime signal math and
 * narration run in the closed engine, which fetches its own market data so the
 * instrument set never appears here. See `lib/engine-client.ts`.
 */

import { engineGet } from '@/lib/engine-client';

export type SignalState = 'on' | 'neutral' | 'off';

export interface RegimeSignal {
    label: string;
    state: SignalState;
    detail: string;
}

export type CrowdMood = 'Extreme Fear' | 'Fear' | 'Neutral' | 'Greed' | 'Extreme Greed';
export type ValuationLevel = 'Cheap' | 'Fair' | 'Expensive' | 'Very expensive';
export type BuffettStanceKey = 'be-greedy' | 'patient-buyer' | 'stay-the-course' | 'be-fearful' | 'hold-and-add';

/** One number behind the engine's valuation read, with its source / as-of. */
export interface ValuationMetric {
    key: string;
    label: string;
    value: number;
    display: string;
    source: string;
    asOf: string;
}

export interface MarketValuation {
    level: ValuationLevel;
    basis: string;
    metrics: ValuationMetric[];
    coverage: { names: number; universe: number };
    asOf: string;
}

/** The engine's long-term, contrarian reading of the regime (Buffett lens). */
export interface BuffettReading {
    stance: BuffettStanceKey;
    label: string;
    headline: string;
    reasoning: string[];
    mood: CrowdMood;
    valuation: ValuationLevel;
    asOf: string;
}

export interface MarketRegime {
    verdict: 'Risk-On' | 'Neutral' | 'Risk-Off' | 'Stress';
    score: number;
    signals: RegimeSignal[];
    narrative: string | null;
    asOf: string;
    // Buffett lens — optional so an older engine response still renders.
    crowdMood?: CrowdMood;
    valuation?: MarketValuation | null;
    buffett?: BuffettReading | null;
}

export async function getMarketRegime(): Promise<MarketRegime | null> {
    return engineGet<MarketRegime | null>('/v1/market/regime', {}, null);
}
