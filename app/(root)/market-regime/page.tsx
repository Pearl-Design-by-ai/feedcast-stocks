import type { Metadata } from 'next';
import AiCommentary from "@/components/ai/AiCommentary";
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import DataDisclaimer from '@/components/DataDisclaimer';
import ScoreMethodology from '@/components/common/ScoreMethodology';
import RelatedLinks from '@/components/common/RelatedLinks';
import MarketRegimeView from '@/components/markets/MarketRegimeView';

export const metadata: Metadata = {
    title: 'Market Regime',
    description:
        'A long-term, Buffett-style reading of the market: the crowd\'s mood (fear vs greed, from trend, breadth, momentum, credit and sentiment signals) weighed against what US stocks cost.',
};

export default function MarketRegimePage() {
    return (
        <div className="flex min-h-screen w-full flex-col gap-6 p-4 md:p-8">
            <header className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="text-3xl font-bold text-gray-100">Market Regime</h1>
                    <p className="max-w-3xl text-base font-semibold text-gray-200">
                        Is the crowd fearful or greedy — and is the market cheap or dear?
                    </p>
                    <p className="max-w-3xl text-sm text-gray-400">
                        Read like a long-term owner, not a trader. Several real signals — the S&amp;P
                        trend, the 50/200 cross, momentum, sector breadth, credit (high-yield vs
                        investment-grade), growth leadership and the Crypto Fear &amp; Greed index —
                        tell us the crowd&apos;s mood. We weigh that mood against what US large caps
                        cost: fear is only an opportunity when price has fallen to value, and greed
                        is a reason for restraint when prices run ahead of it.
                    </p>
                </div>
                <DataDisclaimer className="w-fit" />
            </header>

            <ScoreMethodology
                methodology="Two reads, combined. Crowd mood: the S&P 500 trend, the 50/200 cross, momentum, sector breadth, credit (high-yield vs investment-grade), growth leadership and the Crypto Fear & Greed index are each scored and netted into a mood from Extreme Fear to Extreme Greed. Valuation: the market-cap-weighted forward and trailing P/E of a broad set of US large caps, with the earnings yield set against the 10-year Treasury. The stance comes from a fixed mood × valuation table computed in code; AI only narrates it."
                cadence="Recomputed from end-of-day prices and the daily fundamentals scan, cached for a couple of hours; the mood and stance shift at most about once per trading day after the US close."
                thresholds="Fear with a cheap or fair market reads as an opportunity (be greedy when others are fearful). Fear with an expensive market means cheaper is not yet cheap: keep buying slowly, keep cash ready. Neutral means stay the course. Greed with an expensive market calls for restraint (be fearful when others are greedy). Greed with a cheap or fair market means hold and keep adding modestly. Valuation bands are set against long-run averages of the market multiple."
            />

            <AiCommentary />

            <Suspense
                fallback={
                    <div className="flex items-center gap-2 rounded-xl border border-gray-800 bg-gray-900/40 p-6 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin text-teal-400" />
                        Reading the crowd and the market&apos;s valuation…
                    </div>
                }
            >
                <MarketRegimeView />
            </Suspense>

            <RelatedLinks
                items={[
                    { href: '/buy-sell-signals', label: 'Buy & Sell Signals', desc: 'The shorter-term, trend-following view of the indices' },
                    { href: '/crash-detector', label: 'Crash Detector', desc: 'How much cycle risk sits under the tape' },
                    { href: '/sectors', label: 'Sectors', desc: 'See which sectors are leading the current regime' },
                    { href: '/watchlist', label: 'Watchlists', desc: 'Read your own names against the backdrop' },
                ]}
            />
        </div>
    );
}
