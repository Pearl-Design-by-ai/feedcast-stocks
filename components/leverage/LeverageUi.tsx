/**
 * Presentational pieces for the Leverage Rotation screen (server-safe). One card
 * per 1x↔3x pair: the recommended split, an effective-exposure read, the
 * sub-signals behind it, and an "if the market moves" ladder. Violet/fuchsia
 * accents flag the 3x sleeve, teal the 1x ballast.
 */

import { ArrowUp, ArrowDown, Minus, Rocket, ShieldCheck, TrendingUp, TrendingDown, ShieldAlert, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LeveragePair, LevAction, SubState, LeverageBacktest, PairBacktest, BtLeg, BtPoint, StressReport, PairStress } from '@/lib/leverage';

const fmtNum = (v: number | null) =>
    v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 0 : 2 });

const fmtUSD = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;

const SUB_TONE: Record<SubState, string> = {
    bull: 'bg-emerald-400/10 text-emerald-400',
    neutral: 'bg-gray-700/60 text-gray-400',
    bear: 'bg-red-400/10 text-red-400',
};

const STANCE_TONE: Record<'pos' | 'neutral' | 'neg', string> = {
    pos: 'bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-400/40',
    neutral: 'bg-gray-700/60 text-gray-300',
    neg: 'bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-400/40',
};

/** add/lever-up=violet, hold=gray, trim=amber, de-lever=red. */
const ACTION_TONE: Record<LevAction, { chip: string; dot: string }> = {
    'lever-up': { chip: 'bg-violet-500/10 text-violet-300 ring-1 ring-inset ring-violet-400/30', dot: 'bg-violet-400' },
    hold: { chip: 'bg-gray-700/60 text-gray-300', dot: 'bg-gray-500' },
    trim: { chip: 'bg-amber-500/10 text-amber-400 ring-1 ring-inset ring-amber-400/30', dot: 'bg-amber-400' },
    'de-lever': { chip: 'bg-red-500/10 text-red-400 ring-1 ring-inset ring-red-400/30', dot: 'bg-red-400' },
};

const ACTION_LABEL: Record<LevAction, string> = {
    'lever-up': 'Lever up',
    hold: 'Hold',
    trim: 'Trim',
    'de-lever': 'De-lever',
};

/** One pair card: QQQ↔TQQQ or SPY↔SPXL. */
export function LeveragePairCard({ p }: { p: LeveragePair }) {
    const lev = Math.min(100, Math.max(0, p.leveragedPct));
    const base = Math.min(100, Math.max(0, p.basePct));
    const up = (p.dayChangePct ?? 0) >= 0;

    return (
        <div className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900/40 p-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-100">{p.market}</h3>
                    <p className="text-[11px] text-gray-500">{p.blurb}</p>
                </div>
                <span className={cn('shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold', STANCE_TONE[p.tone])}>
                    {p.stance}
                </span>
            </div>

            {/* Base ETF price + day move */}
            <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-[11px] text-gray-500">{p.baseSymbol}</span>
                <span className="text-2xl font-bold tabular-nums text-gray-100">{fmtNum(p.last)}</span>
                {p.dayChangePct != null && (
                    <span className={cn('inline-flex items-center gap-0.5 text-sm font-semibold tabular-nums', up ? 'text-green-400' : 'text-red-400')}>
                        {up ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                        {Math.abs(p.dayChangePct).toFixed(2)}%
                    </span>
                )}
                {p.limited && <span className="text-[10px] text-gray-600" title="Under ~1 year of history">*</span>}
            </div>

            {/* The recommended split — the headline of the card */}
            <div className="mt-4 rounded-xl border border-violet-400/20 bg-violet-400/[0.04] p-4">
                <div className="flex items-end justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                        <Rocket size={16} className="self-center text-violet-300" />
                        <span className="text-3xl font-bold tabular-nums text-violet-300">{lev}%</span>
                        <span className="text-sm font-semibold text-violet-300/90">{p.leveragedSymbol}</span>
                    </div>
                    <div className="flex items-baseline gap-2 text-right">
                        <span className="text-2xl font-bold tabular-nums text-teal-300">{base}%</span>
                        <span className="text-sm font-semibold text-teal-300/90">{p.baseSymbol}</span>
                    </div>
                </div>
                <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-gray-800">
                    <div className="h-full bg-violet-400" style={{ width: `${lev}%` }} />
                    <div className="h-full bg-teal-400" style={{ width: `${base}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-gray-400">
                        <ShieldCheck size={12} className="text-teal-300" /> Always 100% invested
                    </span>
                    <span className="tabular-nums text-gray-400">
                        Effective exposure <span className="font-bold text-violet-300">≈{p.effExposure.toFixed(2)}x</span>
                    </span>
                </div>
            </div>

            {/* Leverage-appetite gauge */}
            <div className="mt-4">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-gray-500">
                    <span>1x only</span><span>Balanced</span><span>Max 3x</span>
                </div>
                <div className="relative mt-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-gradient-to-r from-teal-500 via-gray-500 to-violet-500" />
                    <span
                        className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gray-950 bg-white shadow"
                        style={{ left: `${Math.min(96, Math.max(4, p.score))}%` }}
                    />
                </div>
                <p className="mt-1 text-right text-[11px] tabular-nums text-gray-500">
                    Leverage score <span className="font-bold text-violet-300">{p.score}</span>/100
                </p>
            </div>

            {/* Sub-signals */}
            <ul className="mt-3 flex flex-col divide-y divide-gray-800/70">
                {p.subs.map((sub) => (
                    <li key={sub.label} className="flex items-start justify-between gap-3 py-2">
                        <div className="min-w-0">
                            <span className="text-xs font-medium text-gray-300">{sub.label}</span>
                            <p className="text-[11px] leading-relaxed text-gray-500">{sub.detail}</p>
                        </div>
                        <span className={cn('mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold', SUB_TONE[sub.state])}>
                            {sub.state === 'bull' ? <ArrowUp size={10} /> : sub.state === 'bear' ? <ArrowDown size={10} /> : <Minus size={10} />}
                            {sub.state === 'bull' ? 'Bullish' : sub.state === 'bear' ? 'Bearish' : 'Neutral'}
                        </span>
                    </li>
                ))}
            </ul>

            {/* Rationale */}
            <p className="mt-3 rounded-lg bg-gray-800/50 p-3 text-xs leading-relaxed text-gray-300">{p.rationale}</p>

            {/* Scenario ladder */}
            {p.ladder.length > 0 && (
                <div className="mt-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-500">When {p.baseSymbol} moves — the ladder</p>
                    <ul className="flex flex-col gap-2">
                        {p.ladder.map((step, i) => {
                            const tone = ACTION_TONE[step.action];
                            return (
                                <li key={i} className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className={cn('inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold', tone.chip)}>
                                                    <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
                                                    {ACTION_LABEL[step.action]}
                                                </span>
                                                <span className="truncate text-xs font-semibold text-gray-200">{step.scenario}</span>
                                            </div>
                                            {(step.movePct != null || step.level != null) && (
                                                <p className="mt-1 text-[11px] tabular-nums text-gray-500">
                                                    {step.movePct != null && <span>{step.movePct > 0 ? '+' : ''}{step.movePct.toFixed(1)}%</span>}
                                                    {step.movePct != null && step.level != null && <span> · </span>}
                                                    {step.level != null && <span>{p.baseSymbol} {fmtNum(step.level)}</span>}
                                                </p>
                                            )}
                                        </div>
                                        <span className="shrink-0 text-right text-[11px] font-semibold tabular-nums">
                                            <span className="text-violet-300">{step.leveragedPct}%</span>
                                            <span className="text-gray-500"> / </span>
                                            <span className="text-teal-300">{step.basePct}%</span>
                                        </span>
                                    </div>
                                    <p className="mt-1.5 text-[11px] leading-relaxed text-gray-400">{step.note}</p>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}

/** Small day-trend chip reused if needed. */
export function MiniTrend({ up }: { up: boolean }) {
    return up
        ? <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-400"><TrendingUp size={12} />up</span>
        : <span className="inline-flex items-center gap-0.5 text-[11px] text-red-400"><TrendingDown size={12} />down</span>;
}

// ── YTD backtest ────────────────────────────────────────────────────────────

/** Dual-axis-free equity sparkline: strategy (violet) vs plain 1x (teal) vs naked 3x (faint). */
function Sparkline({ curve }: { curve: BtPoint[] }) {
    const n = curve.length;
    if (n < 2) return null;
    const all = curve.flatMap((p) => [p.strat, p.flat, p.lev3x]);
    const min = Math.min(...all);
    const max = Math.max(...all);
    const span = max - min || 1;
    const x = (i: number) => (i / (n - 1)) * 100;
    const y = (v: number) => 100 - ((v - min) / span) * 100;
    const line = (key: 'strat' | 'flat' | 'lev3x') => curve.map((p, i) => `${x(i).toFixed(2)},${y(p[key]).toFixed(2)}`).join(' ');
    const yBase = y(curve[0].strat); // the $100k start line

    return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-24 w-full" aria-hidden>
            <line x1="0" x2="100" y1={yBase} y2={yBase} style={{ stroke: 'var(--paper-hair)' }} strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
            <polyline points={line('lev3x')} fill="none" style={{ stroke: 'var(--paper-hair)' }} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <polyline points={line('flat')} fill="none" style={{ stroke: 'var(--paper-ink)' }} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <polyline points={line('strat')} fill="none" style={{ stroke: 'var(--brand)' }} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

function LegRow({ label, color, leg, highlight }: { label: string; color: string; leg: BtLeg; highlight?: boolean }) {
    const pos = leg.retPct >= 0;
    return (
        <div className={cn('flex items-center justify-between gap-3 rounded-lg px-3 py-2', highlight ? 'bg-violet-400/[0.06] ring-1 ring-inset ring-violet-400/20' : 'bg-gray-900/60')}>
            <div className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className={cn('truncate text-xs', highlight ? 'font-semibold text-gray-100' : 'text-gray-300')}>{label}</span>
            </div>
            <div className="flex shrink-0 items-baseline gap-3 text-right tabular-nums">
                <span className="text-sm font-bold text-gray-100">{fmtUSD(leg.value)}</span>
                <span className={cn('w-16 text-xs font-semibold', pos ? 'text-emerald-400' : 'text-red-400')}>{pos ? '+' : ''}{leg.retPct.toFixed(1)}%</span>
                <span className="hidden w-20 text-[11px] text-gray-500 sm:inline" title="Worst peak-to-trough drawdown over the window">dd {leg.maxDdPct.toFixed(1)}%</span>
            </div>
        </div>
    );
}

/** One pair's YTD backtest: rotation strategy vs plain 1x vs naked 3x, from $100k. */
export function PairBacktestCard({ p }: { p: PairBacktest }) {
    const beatFlat = p.strategy.value - p.flat.value;
    return (
        <div className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900/40 p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-100">{p.market} <span className="font-mono text-xs font-normal text-gray-500">{p.baseSymbol}/{p.leveragedSymbol}</span></h3>
                    <p className="text-[11px] text-gray-500">{p.startDate} → {p.endDate} · {p.days} trading days · avg {p.avgLeveragedPct}% in {p.leveragedSymbol}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-gray-800/70 px-2.5 py-1 text-[11px] font-semibold text-gray-300">from {fmtUSD(p.startValue)}</span>
            </div>

            <div className="mt-4">
                <Sparkline curve={p.curve} />
            </div>

            <div className="mt-3 flex flex-col gap-1.5">
                <LegRow label={`Rotation strategy (${p.leveragedSymbol}↔${p.baseSymbol})`} color="var(--brand)" leg={p.strategy} highlight />
                <LegRow label={`Plain ${p.baseSymbol} (1x buy & hold)`} color="var(--paper-ink)" leg={p.flat} />
                <LegRow label={`Buy & hold ${p.leveragedSymbol} (3x, no timing)`} color="var(--paper-hair)" leg={p.lev3x} />
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
                The rotation ended at <span className="font-semibold text-violet-300">{fmtUSD(p.strategy.value)}</span> —{' '}
                <span className={cn('font-semibold', beatFlat >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                    {beatFlat >= 0 ? '+' : '−'}{fmtUSD(Math.abs(beatFlat))} {beatFlat >= 0 ? 'ahead of' : 'behind'}
                </span>{' '}
                plain {p.baseSymbol}, at a worst drawdown of {p.strategy.maxDdPct.toFixed(1)}% vs {p.lev3x.maxDdPct.toFixed(1)}% for naked {p.leveragedSymbol}.
            </p>
        </div>
    );
}

/** The full YTD backtest section. */
export function BacktestSection({ bt }: { bt: LeverageBacktest }) {
    if (bt.pairs.length === 0) return null;
    return (
        <section className="flex flex-col gap-4">
            <div>
                <h2 className="text-xl font-bold text-gray-100">{bt.label} backtest — $100k each</h2>
                <p className="mt-1 max-w-3xl text-sm text-gray-400">
                    What <span className="text-gray-200">$100,000</span> would be worth today if, every day over this window, you had held the
                    mix this screen recommended off the <em>prior</em> close (no lookahead, daily rebalance, on the real {`${bt.pairs[0]?.leveragedSymbol}/${bt.pairs.at(-1)?.leveragedSymbol}`} prices) —
                    versus simply buying and holding the plain 1x, and versus holding the 3x with no timing at all. Net of ~{bt.costBps} bps per {bt.rebal} rebalance; gross of taxes.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full" style={{ backgroundColor: 'var(--brand)' }} /> Rotation strategy</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full" style={{ backgroundColor: 'var(--paper-ink)' }} /> Plain 1x</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full" style={{ backgroundColor: 'var(--paper-hair)' }} /> Buy & hold 3x</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-0 w-3 border-t border-dashed border-gray-600" /> $100k start</span>
                </div>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {bt.pairs.map((p) => (
                    <PairBacktestCard key={p.key} p={p} />
                ))}
            </div>
        </section>
    );
}

// ── Stress test ─────────────────────────────────────────────────────────────

/** Equity sparkline that shades the shock region (everything past shockStartIdx). */
function StressSparkline({ curve, shockStartIdx }: { curve: BtPoint[]; shockStartIdx: number }) {
    const n = curve.length;
    if (n < 2) return null;
    const all = curve.flatMap((p) => [p.strat, p.flat, p.lev3x]);
    const min = Math.min(...all);
    const max = Math.max(...all);
    const span = max - min || 1;
    const x = (i: number) => (i / (n - 1)) * 100;
    const y = (v: number) => 100 - ((v - min) / span) * 100;
    const line = (key: 'strat' | 'flat' | 'lev3x') => curve.map((p, i) => `${x(i).toFixed(2)},${y(p[key]).toFixed(2)}`).join(' ');
    const shockX = x(shockStartIdx);

    return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-28 w-full" aria-hidden>
            <rect x={shockX} y="0" width={100 - shockX} height="100" style={{ fill: 'var(--down)' }} opacity="0.06" />
            <line x1={shockX} x2={shockX} y1="0" y2="100" style={{ stroke: 'var(--down)' }} strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
            <polyline points={line('lev3x')} fill="none" style={{ stroke: 'var(--paper-hair)' }} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <polyline points={line('flat')} fill="none" style={{ stroke: 'var(--paper-ink)' }} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <polyline points={line('strat')} fill="none" style={{ stroke: 'var(--brand)' }} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

function StressLegRow({ label, color, leg, shockPct, peak, highlight }: { label: string; color: string; leg: BtLeg; shockPct: number; peak: number; highlight?: boolean }) {
    return (
        <div className={cn('grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 sm:grid-cols-[1fr_auto_auto_auto]', highlight ? 'bg-violet-400/[0.06] ring-1 ring-inset ring-violet-400/20' : 'bg-gray-900/60')}>
            <div className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className={cn('truncate text-xs', highlight ? 'font-semibold text-gray-100' : 'text-gray-300')}>{label}</span>
            </div>
            <div className="text-right text-[11px] tabular-nums text-gray-500" title="Value at the moment the shock hits">
                <span className="hidden sm:inline">peak </span>{fmtUSD(peak)}
            </div>
            <div className={cn('text-right text-sm font-bold tabular-nums', shockPct < 0 ? 'text-red-400' : 'text-emerald-400')} title="Shock-only change from the pre-shock peak">
                {shockPct >= 0 ? '+' : ''}{shockPct.toFixed(1)}%
            </div>
            <div className="text-right text-xs font-semibold tabular-nums text-gray-200" title="Value after the shock">{fmtUSD(leg.value)}</div>
        </div>
    );
}

/** One pair's stress outcome: real run-up then the synthetic shock. */
export function StressPairCard({ p }: { p: PairStress }) {
    const keep = p.strategy.value - p.lev3x.value;
    return (
        <div className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900/40 p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-100">{p.market} <span className="font-mono text-xs font-normal text-gray-500">{p.baseSymbol}/{p.leveragedSymbol}</span></h3>
                    <p className="text-[11px] text-gray-500">Red zone = the shock. Rotation cut leverage to a low of <span className="font-semibold text-violet-300">{p.minLeveragedPct}%</span> {p.leveragedSymbol} as it hit.</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300 ring-1 ring-inset ring-red-400/30">
                    <ShieldAlert size={12} /> stress
                </span>
            </div>

            <div className="mt-4">
                <StressSparkline curve={p.curve} shockStartIdx={p.shockStartIdx} />
            </div>

            <div className="mt-1 mb-2 grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-3 text-[9px] font-bold uppercase tracking-wider text-gray-600">
                <span>Strategy</span><span className="hidden text-right sm:block">At shock</span><span className="text-right">Shock Δ</span><span className="text-right">After</span>
            </div>
            <div className="flex flex-col gap-1.5">
                <StressLegRow label={`Rotation (${p.leveragedSymbol}↔${p.baseSymbol})`} color="var(--brand)" leg={p.strategy} shockPct={p.shockStratPct} peak={p.peakStrat} highlight />
                <StressLegRow label={`Plain ${p.baseSymbol} (1x)`} color="var(--paper-ink)" leg={p.flat} shockPct={p.shockFlatPct} peak={p.peakFlat} />
                <StressLegRow label={`Buy & hold ${p.leveragedSymbol} (3x)`} color="var(--paper-hair)" leg={p.lev3x} shockPct={p.shockLev3xPct} peak={p.peakLev3x} />
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
                Through the shock the rotation lost <span className="font-semibold text-red-400">{p.shockStratPct.toFixed(1)}%</span> vs{' '}
                <span className="font-semibold text-red-400">{p.shockLev3xPct.toFixed(1)}%</span> for naked {p.leveragedSymbol} —
                ending <span className={cn('font-semibold', keep >= 0 ? 'text-emerald-400' : 'text-red-400')}>{fmtUSD(Math.abs(keep))} {keep >= 0 ? 'more' : 'less'}</span> in hand
                by de-levering as the trend broke.
            </p>
        </div>
    );
}

/** The full stress section: scenario summary + a card per pair. */
export function StressSection({ report }: { report: StressReport }) {
    if (report.pairs.length === 0) return null;
    const s = report.scenario;
    return (
        <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-red-400/20 bg-red-400/[0.03] p-4 md:p-5">
                <h3 className="flex items-center gap-2 text-base font-semibold text-gray-100"><Zap size={16} className="text-red-400" /> {s.label}</h3>
                {s.desc && <p className="mt-0.5 text-xs text-gray-400">{s.desc}</p>}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-md bg-gray-900/60 px-2 py-1 text-gray-300">Drop <span className="font-bold text-red-300">−{s.dropPct}%</span> over {s.dropDays}d</span>
                    <span className="rounded-md bg-gray-900/60 px-2 py-1 text-gray-300">Recover <span className="font-bold text-emerald-300">{s.recoverPct}%</span>{s.recoverDays ? ` over ${s.recoverDays}d` : ''}</span>
                    <span className="rounded-md bg-gray-900/60 px-2 py-1 text-gray-300">VIX <span className="font-bold text-amber-300">{s.vix}</span></span>
                    <span className="rounded-md bg-gray-900/60 px-2 py-1 text-gray-300">Run-up: {report.label}, {report.rebal}, {report.costBps}bps</span>
                </div>
                <p className="mt-2 text-[11px] text-gray-500">$100k grows over the real {report.label.toLowerCase()} window, then the synthetic shock hits — the 3x leg runs real daily-reset math (with decay), and the rotation de-levers as the 200-day breaks.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {report.pairs.map((p) => (
                    <StressPairCard key={p.key} p={p} />
                ))}
            </div>
            <p className="text-[10px] leading-relaxed text-gray-600">{report.disclaimer}</p>
        </div>
    );
}
