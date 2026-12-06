import { Sparkles } from 'lucide-react';
import { getMarketRegime, type SignalState } from '@/lib/actions/regime.actions';
import { buffettCard, crowdLine, crowdMoodOf, SIGNAL_MOOD_LABEL } from '@/lib/buffett-view';

const VERDICT_COLOR: Record<string, string> = {
    'Risk-On': 'var(--up)',
    Neutral: 'var(--paper-muted)',
    'Risk-Off': 'var(--caution)',
    Stress: 'var(--down)',
};

function stateChip(state: SignalState) {
    if (state === 'on') return 'bg-green-500/15 text-green-400';
    if (state === 'off') return 'bg-red-500/15 text-red-400';
    return 'bg-gray-700/60 text-gray-400';
}

function Narrative({ text }: { text: string }) {
    return (
        <div className="mt-4 flex gap-2 rounded-lg bg-gray-800/50 p-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
            <p className="text-sm leading-relaxed text-gray-300">{text}</p>
        </div>
    );
}

export default async function MarketRegimeView() {
    const regime = await getMarketRegime();

    if (!regime) {
        return (
            <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-6 text-sm text-gray-500">
                Market-regime data is unavailable right now — please check back shortly.
            </div>
        );
    }

    const color = VERDICT_COLOR[regime.verdict] ?? 'var(--paper-muted)';
    const mood = crowdMoodOf(regime);
    const card = buffettCard(regime);

    return (
        <div className="flex flex-col gap-5">
            {/* Buffett reading — the long-term, contrarian take on the crowd */}
            {card && (
                <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-xs uppercase tracking-wide text-gray-500">{card.eyebrow}</span>
                            <span className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--brand)' }}>
                                {card.headline}
                            </span>
                        </div>
                        <span className="shrink-0 rounded-full bg-gray-800/60 px-2.5 py-1 text-xs font-medium text-gray-300">
                            {card.label}
                        </span>
                    </div>

                    {card.oneLine && <p className="mt-3 max-w-3xl text-base text-gray-200">{card.oneLine}</p>}

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {card.chips.map((chip) => (
                            <div key={chip.title} className="rounded-lg bg-gray-800/50 p-3">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-xs uppercase tracking-wide text-gray-500">{chip.title}</span>
                                    <span className="text-sm font-semibold text-gray-100">{chip.value}</span>
                                </div>
                                {chip.numbers.length > 0 && (
                                    <dl className="mt-2 flex flex-col gap-1">
                                        {chip.numbers.map((n) => (
                                            <div key={n.label} className="flex items-baseline justify-between gap-2 text-xs" title={n.source}>
                                                <dt className="text-gray-400">{n.label}</dt>
                                                <dd className="tabular-nums text-gray-200">{n.display}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                )}
                            </div>
                        ))}
                    </div>

                    {card.more.length > 0 && (
                        <ul className="mt-4 flex list-disc flex-col gap-1.5 pl-5 text-sm text-gray-300">
                            {card.more.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    )}

                    {regime.narrative && <Narrative text={regime.narrative} />}

                    {regime.valuation && regime.valuation.metrics.length > 0 && (
                        <p className="mt-3 text-[11px] text-gray-600">
                            Valuation: {regime.valuation.metrics.map((m) => `${m.label} — ${m.source}`).join('; ')}. As of{' '}
                            {regime.valuation.asOf}.
                        </p>
                    )}
                    <p className="mt-1 text-[11px] text-gray-600">
                        A long-term owner&apos;s reading, as of {card.asOf}. No single-stock calls, no price
                        targets. Educational only — not investment advice.
                    </p>
                </div>
            )}

            {/* Crowd mood — the existing regime signals, read as what the crowd is doing */}
            <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <span className="text-xs uppercase tracking-wide text-gray-500">Crowd mood (what the market is doing)</span>
                        <span className="text-3xl font-bold" style={{ color }}>
                            {mood}
                        </span>
                        <span className="text-sm text-gray-400">
                            {crowdLine(mood)} — signals read {regime.verdict}.
                        </span>
                    </div>
                    <span className="text-sm text-gray-500">end-of-day · as of {regime.asOf}</span>
                </div>

                <div
                    className="relative mt-5 h-2.5 w-full rounded-full"
                    style={{ background: 'linear-gradient(90deg,var(--down) 0 25%,var(--caution) 25% 45%,var(--paper-hair) 45% 55%,var(--up) 55% 100%)' }}
                >
                    <span
                        className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gray-950 bg-white shadow"
                        style={{ left: `${Math.min(100, Math.max(0, regime.score))}%` }}
                    />
                </div>
                <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wide text-gray-500">
                    <span>Fearful (risk-off)</span>
                    <span>Greedy (risk-on)</span>
                </div>

                {!card && regime.narrative && <Narrative text={regime.narrative} />}

                <h3 className="mb-1 mt-5 text-sm font-semibold text-gray-100">Contributing signals</h3>
                <ul className="flex flex-col divide-y divide-gray-800/70">
                    {regime.signals.map((s) => (
                        <li key={s.label} className="flex items-center justify-between gap-3 py-3">
                            <div className="flex flex-col">
                                <span className="text-sm font-medium text-gray-200">{s.label}</span>
                                <span className="text-xs text-gray-500">{s.detail}</span>
                            </div>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${stateChip(s.state)}`}>
                                {SIGNAL_MOOD_LABEL[s.state]}
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="mt-3 text-[11px] text-gray-600">
                    Signals computed from end-of-day prices &amp; the Crypto Fear &amp; Greed index. They describe
                    the crowd&apos;s mood, not what to do about it. Educational only — not investment advice.
                </p>
            </div>
        </div>
    );
}
