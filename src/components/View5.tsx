import { useMemo, useEffect, useState } from 'react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Line,
} from 'recharts';
import {
  computeDailyAnnualKPIs,
  getLastCompleteWeek,
  getDataIsoYear,
  type AccData,
} from '../utils/dataHelpers';
import { FRENCH_ACC } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';

const CRNA_COLORS: Record<string, string> = {
  BREST: '#006398',
  BORDEAUX: '#B45309',
  MARSEILLE: '#8b5cf6',
  REIMS: '#005D42',
  PARIS: '#BE0037',
};

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return Math.round(value).toLocaleString('fr-FR');
};

const formatCompact = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return value.toString();
};

const formatDateFr = (dateStr: string): string => {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

interface FlightsTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
}

const FlightsTooltip = ({ active, payload, label }: FlightsTooltipProps) => {
  if (!active || !payload || !payload.length) return null;
  const sorted = [...payload].sort((a, b) => (b.value || 0) - (a.value || 0));
  return (
    <div className="tooltip" style={{ minWidth: 180 }}>
      <div className="tooltip-title font-mono">
        Semaine {label}
      </div>
      {sorted.map((entry, i) => (
        <div key={i} className="grid-2-auto my-0.5" style={{ gap: 8 }}>
          <span className="flex items-center gap-1.5 font-medium" style={{ color: entry.color }}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="text-right font-mono tabular-nums">
            {formatNumber(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

interface CrnaStat {
  acc: string;
  name: string;
  color: string;
  totalDelayN: number;
  totalDelayN1: number;
  cumulVolsN: number;
  cumulVolsN1: number;
  delayAvgN: number;
  delayAvgN1: number;
  gapDelayAvgPct: number;
  evolVolsPct: number;
  dominantCauseLabel: string;
  dominantCausePct: number;
  flightsArr: number[];
  flightsPrevArr: number[];
}

interface View5Props {
  data: Record<string, AccData>;
  selectedAcc?: string;
  isActive?: boolean;
}

const View5 = ({ data, selectedAcc, isActive }: View5Props) => {
  const firstAcc = FRENCH_ACC.map(acc => data[acc]).find(Boolean);
  const currentYear = getDataIsoYear(firstAcc);
  const previousYear = currentYear - 1;

  const [highlightedAcc, setHighlightedAcc] = useState<string | null>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
      return () => clearTimeout(timer);
    }
  }, [isActive]);

  const lastWeekWithData = useMemo(() => {
    let minComplete = 53;
    FRENCH_ACC.forEach(acc => {
      if (data[acc]) {
        const complete = getLastCompleteWeek(data[acc]);
        if (complete < minComplete) minComplete = complete;
      }
    });
    return minComplete || 1;
  }, [data]);

  const commonLastDate = useMemo(() => {
    let minDate = '';
    FRENCH_ACC.forEach(acc => {
      if (!data[acc]) return;
      const { lastDate } = computeDailyAnnualKPIs(data[acc]);
      if (lastDate && (!minDate || lastDate < minDate)) {
        minDate = lastDate;
      }
    });
    return minDate;
  }, [data]);

  const crnaStats = useMemo<CrnaStat[]>(() => {
    return FRENCH_ACC.map((acc): CrnaStat | null => {
      const accData = data[acc];
      if (!accData?.annual) return null;

      const daily = computeDailyAnnualKPIs(accData, commonLastDate || undefined);
      const flightsArr = accData.annual.flights || [];
      const flightsPrevArr = accData.annual.flightsPreviousYear || [];

      const causeEntries = [
        { label: 'Capacity', value: daily.causes.capacity },
        { label: 'Weather', value: daily.causes.weather },
        { label: 'Other', value: daily.causes.other },
        { label: 'Disruption', value: daily.causes.disruption },
      ];
      const totalCauses = causeEntries.reduce((s, c) => s + c.value, 0) || 1;
      const topCause = causeEntries.reduce((best, cur) => (cur.value > best.value ? cur : best), causeEntries[0]);

      return {
        acc,
        name: acc.replace(' ACC', ''),
        color: CRNA_COLORS[acc.replace(' ACC', '')] || '#888',
        totalDelayN: daily.totalDelay,
        totalDelayN1: daily.totalDelayPrev,
        cumulVolsN: daily.flights,
        cumulVolsN1: daily.flightsPrev,
        delayAvgN: daily.avgDelay,
        delayAvgN1: daily.avgDelayPrev,
        gapDelayAvgPct: daily.avgDelayPct,
        evolVolsPct: daily.flightsPct,
        dominantCauseLabel: topCause.label,
        dominantCausePct: (topCause.value / totalCauses) * 100,
        flightsArr,
        flightsPrevArr,
      };
    }).filter((stat): stat is CrnaStat => stat !== null);
  }, [data, commonLastDate]);

  // Classement par délai moyen croissant
  const rankedKPIs = useMemo(() => {
    const ranked = [...crnaStats].sort((a, b) => a.delayAvgN - b.delayAvgN);
    return ranked.map((stat, idx) => ({ ...stat, rank: idx + 1 }));
  }, [crnaStats]);

  // Moyenne réseau DSNA + échelle pour le graphique horizontal
  const { dsnaAvg, barMaxScale } = useMemo(() => {
    const totalF = crnaStats.reduce((s, c) => s + c.cumulVolsN, 0);
    const totalD = crnaStats.reduce((s, c) => s + c.totalDelayN, 0);
    const avg = totalF > 0 ? totalD / totalF : 0;
    const maxVal = Math.max(0.5, avg, ...crnaStats.map(c => c.delayAvgN));
    const scale = Math.ceil(maxVal * 1.15 * 10) / 10;
    return { dsnaAvg: avg, barMaxScale: scale };
  }, [crnaStats]);

  const dsnaAvgPct = barMaxScale > 0 ? Math.min(100, (dsnaAvg / barMaxScale) * 100) : 0;

  // Données courbe hebdomadaire des vols
  const flightsChartData = useMemo(() => {
    const points: Array<Record<string, number>> = [];
    for (let w = 1; w <= lastWeekWithData; w++) {
      const point: Record<string, number> = { week: w };
      crnaStats.forEach(stat => {
        point[stat.name] = Math.round(stat.flightsArr[w - 1] || 0);
      });
      points.push(point);
    }
    return points;
  }, [crnaStats, lastWeekWithData]);

  const { yMin, yMax, yTicks } = useMemo(() => {
    let max = 1;
    let min = Infinity;
    crnaStats.forEach(stat => {
      for (let i = 0; i < lastWeekWithData; i++) {
        const val = stat.flightsArr[i] || 0;
        if (val > max) max = val;
        if (val < min && val > 0) min = val;
      }
    });
    if (min === Infinity) min = 0;
    const padding = Math.max(200, min * 0.2);
    const rawMin = Math.max(0, min - padding);
    const yMinV = Math.floor(rawMin / 100) * 100;
    const yMaxV = Math.ceil(max / 100) * 100;
    const range = yMaxV - yMinV;
    let step = 100;
    if (range > 2000) step = 500;
    if (range > 5000) step = 1000;
    if (range > 10000) step = 2000;
    const ticks = [];
    for (let v = yMinV; v <= yMaxV; v += step) ticks.push(v);
    if (ticks[ticks.length - 1] < yMaxV) ticks.push(yMaxV);
    return { yMin: yMinV, yMax: yMaxV, yTicks: ticks };
  }, [crnaStats, lastWeekWithData]);

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {/* ─── Graphique 1 : Délai Moyen par Vol par ACC (Stitch + ligne moyenne DSNA) ─── */}
      <section
        aria-label="Graphique du délai moyen par ACC"
        className="theme-card p-4 sm:p-6 flex flex-col gap-4"
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              Délai Moyen par Vol par ACC — Cumul {currentYear}
            </h2>
            <p className="text-xs sm:text-[13px] mt-0.5 theme-text-secondary tabular-nums">
              Moyenne réseau DSNA :{' '}
              <strong className="font-mono text-primary">{dsnaAvg.toFixed(2)} min/vol</strong>
              {commonLastDate ? ` · Au ${formatDateFr(commonLastDate)}` : ''}
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-4 text-xs theme-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--brand-primary)' }} />
              ACC actif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--outline-strong)' }} />
              Sous moyenne DSNA
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--status-negative)' }} />
              Au-dessus moyenne
            </span>
          </div>
        </header>

        {/* Desktop horizontal bars */}
        <div className="hidden md:flex flex-col gap-2.5 pt-1">
          {rankedKPIs.map(stat => {
            const isActiveAcc = selectedAcc === stat.acc;
            const isAboveAvg = stat.delayAvgN > dsnaAvg;
            const widthPct = barMaxScale > 0 ? Math.min(100, (stat.delayAvgN / barMaxScale) * 100) : 0;
            const barColor = isActiveAcc
              ? 'var(--brand-primary)'
              : isAboveAvg
                ? 'var(--status-negative)'
                : 'var(--outline-strong)';
            const isGapBetter = stat.gapDelayAvgPct <= 0;

            return (
              <div
                key={stat.acc}
                className="grid grid-cols-12 items-center gap-4 rounded-[8px] px-2 py-1.5"
                style={
                  isActiveAcc
                    ? { backgroundColor: 'var(--status-positive-bg-soft)' }
                    : undefined
                }
              >
                <span
                  className="col-span-3 text-[13px] font-semibold truncate"
                  style={{ color: isActiveAcc ? 'var(--brand-primary)' : 'var(--text-primary)' }}
                >
                  {stat.acc} {isActiveAcc ? '★' : ''}
                </span>
                <div
                  className="col-span-7 relative h-7 rounded overflow-hidden flex items-center"
                  style={{ backgroundColor: 'var(--bg-card-alt)' }}
                >
                  <div
                    className="h-full rounded transition-all"
                    style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                  />
                  <div
                    className="absolute inset-y-0 border-l-2 border-dashed pointer-events-none"
                    style={{ left: `${dsnaAvgPct}%`, borderColor: 'var(--outline-strong)' }}
                    title={`Moyenne DSNA : ${dsnaAvg.toFixed(2)} min/vol`}
                  />
                </div>
                <div className="col-span-2 flex items-center justify-end gap-3 font-mono text-xs tabular-nums">
                  <span
                    className="font-semibold"
                    style={{ color: isActiveAcc ? 'var(--brand-primary)' : 'var(--text-primary)' }}
                  >
                    {stat.delayAvgN.toFixed(2)} min
                  </span>
                  <span
                    className="font-semibold"
                    style={{ color: isGapBetter ? 'var(--status-positive)' : 'var(--status-negative)' }}
                  >
                    {stat.gapDelayAvgPct >= 0 ? '+' : ''}{stat.gapDelayAvgPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-12 items-center gap-4 pt-2 border-t theme-border px-2">
            <span className="col-span-3 font-mono text-xs theme-text-muted">Axe (min/vol)</span>
            <div className="col-span-7 flex items-center justify-between font-mono text-xs theme-text-muted tabular-nums">
              <span>0.00</span>
              <span>{(barMaxScale * 0.25).toFixed(2)}</span>
              <span>{(barMaxScale * 0.5).toFixed(2)}</span>
              <span className="font-semibold text-primary">Moy. {dsnaAvg.toFixed(2)}</span>
              <span>{barMaxScale.toFixed(2)}</span>
            </div>
            <span className="col-span-2" />
          </div>
        </div>

        {/* Mobile horizontal bars */}
        <div className="md:hidden flex flex-col gap-2">
          {rankedKPIs.map(stat => {
            const isActiveAcc = selectedAcc === stat.acc;
            const isAboveAvg = stat.delayAvgN > dsnaAvg;
            const widthPct = barMaxScale > 0 ? Math.min(100, (stat.delayAvgN / barMaxScale) * 100) : 0;
            const barColor = isActiveAcc
              ? 'var(--brand-primary)'
              : isAboveAvg
                ? 'var(--status-negative)'
                : 'var(--outline-strong)';
            return (
              <div key={stat.acc} className="flex items-center gap-2.5">
                <span
                  className="w-20 text-xs font-semibold truncate shrink-0"
                  style={{ color: isActiveAcc ? 'var(--brand-primary)' : 'var(--text-primary)' }}
                >
                  {stat.name} {isActiveAcc ? '★' : ''}
                </span>
                <div
                  className="flex-1 relative h-4 rounded overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-card-alt)' }}
                >
                  <div className="h-full rounded" style={{ width: `${widthPct}%`, backgroundColor: barColor }} />
                  <div
                    className="absolute inset-y-0 border-l border-dashed pointer-events-none"
                    style={{ left: `${dsnaAvgPct}%`, borderColor: 'var(--outline-strong)' }}
                  />
                </div>
                <span
                  className="w-11 text-right font-mono text-xs font-semibold tabular-nums shrink-0"
                  style={{ color: isActiveAcc ? 'var(--brand-primary)' : 'var(--text-primary)' }}
                >
                  {stat.delayAvgN.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── Tableau comparatif DSNA ─── */}
      <section className="theme-card p-4 sm:p-6 flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
            Classement des Centres En Route (ACC) — Cumul {currentYear}
          </h2>
          <span className="font-mono text-xs theme-text-muted tabular-nums">
            5 ACC DSNA{commonLastDate ? ` · Au ${formatDateFr(commonLastDate)}` : ''}
          </span>
        </header>

        {/* Mobile : 5 cartes compactes */}
        <div className="flex flex-col gap-2 md:hidden">
          {rankedKPIs.map(stat => {
            const isActiveAcc = selectedAcc === stat.acc;
            const isDelayBetter = stat.gapDelayAvgPct <= 0;
            return (
              <article
                key={stat.acc}
                className="rounded-[8px] p-3 border flex items-center justify-between gap-2"
                style={
                  isActiveAcc
                    ? {
                        backgroundColor: 'var(--status-positive-bg)',
                        color: 'var(--status-positive-fg)',
                        borderColor: 'var(--brand-primary)',
                      }
                    : {
                        backgroundColor: 'var(--bg-card-alt)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold truncate">
                    {stat.rank}. {stat.acc} {isActiveAcc ? '(Actif)' : ''}
                  </span>
                  <span className="font-mono text-[11px] opacity-80 tabular-nums truncate">
                    {formatNumber(stat.cumulVolsN)} vols · {stat.dominantCauseLabel} {stat.dominantCausePct.toFixed(0)}%
                  </span>
                </div>
                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <span className="font-headline text-sm font-bold">
                    {stat.delayAvgN.toFixed(2)} min
                  </span>
                  <span
                    className="font-mono text-xs font-semibold"
                    style={
                      !isActiveAcc
                        ? { color: isDelayBetter ? 'var(--status-positive)' : 'var(--status-negative)' }
                        : undefined
                    }
                  >
                    {stat.gapDelayAvgPct >= 0 ? '+' : ''}{stat.gapDelayAvgPct.toFixed(2)}%
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Desktop : tableau 7 colonnes */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="border-b theme-border">
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary">#</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary">Centre ACC</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary text-right">Vols {currentYear}</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary text-right">Délai Total</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary text-right">Délai Moyen / Vol</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary text-right">Écart vs {previousYear}</th>
                <th className="py-2.5 px-2 text-xs font-semibold theme-text-secondary text-right">Cause dominante</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {rankedKPIs.map(stat => {
                const isActiveAcc = selectedAcc === stat.acc;
                const isDelayBetter = stat.gapDelayAvgPct <= 0;

                return (
                  <tr
                    key={stat.acc}
                    style={
                      isActiveAcc
                        ? { backgroundColor: 'var(--status-positive-bg)', color: 'var(--status-positive-fg)' }
                        : undefined
                    }
                  >
                    <td className="py-3 px-2 font-mono text-xs font-semibold">{stat.rank}</td>
                    <td className="py-3 px-2 text-[13px] font-semibold">
                      {stat.acc} {isActiveAcc ? '(Actif)' : ''}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-right tabular-nums">
                      {formatNumber(stat.cumulVolsN)}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-right tabular-nums">
                      {formatNumber(stat.totalDelayN)} min
                    </td>
                    <td className="py-3 px-2 font-mono text-xs font-semibold text-right tabular-nums">
                      {stat.delayAvgN.toFixed(2)} min
                    </td>
                    <td
                      className="py-3 px-2 font-mono text-xs font-semibold text-right tabular-nums"
                      style={
                        !isActiveAcc
                          ? { color: isDelayBetter ? 'var(--status-positive)' : 'var(--status-negative)' }
                          : undefined
                      }
                    >
                      {stat.gapDelayAvgPct >= 0 ? '+' : ''}{stat.gapDelayAvgPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-2 text-xs text-right tabular-nums">
                      {stat.dominantCauseLabel} ({stat.dominantCausePct.toFixed(0)}%)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ─── Graphique 2 (conservé) : Évolution hebdomadaire des vols par CRNA ─── */}
      <section className="theme-card p-4 sm:p-6 flex flex-col gap-3">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <div>
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              Évolution Hebdomadaire des Vols par CRNA
            </h2>
            <p className="text-xs sm:text-[13px] mt-0.5 theme-text-secondary">
              Cliquez sur un CRNA dans la légende pour l’isoler
            </p>
          </div>
          {highlightedAcc && (
            <button
              type="button"
              onClick={() => setHighlightedAcc(null)}
              className="control-surface text-xs font-semibold px-3 py-1.5 inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
              Réinitialiser
            </button>
          )}
        </div>
        <div style={{ width: '100%', height: isMobile ? 280 : 360 }}>
          <ResponsiveContainer>
            <ComposedChart data={flightsChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="week"
                stroke="var(--text-muted)"
                type="category"
                domain={[1, lastWeekWithData]}
                ticks={Array.from({ length: lastWeekWithData }, (_, i) => i + 1)}
                tickFormatter={(v) => `S${v}`}
                interval={Math.max(0, Math.floor(lastWeekWithData / (isMobile ? 7 : 12)) - 1)}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={{ stroke: 'var(--outline-strong)' }}
              />
              <YAxis
                stroke="var(--text-muted)"
                domain={[yMin, yMax]}
                ticks={yTicks}
                tickFormatter={formatCompact}
                width={isMobile ? 42 : 52}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<FlightsTooltip />} />
              <Legend
                onClick={(e) => {
                  const name = typeof e.dataKey === 'string' ? e.dataKey : null;
                  if (name) {
                    setHighlightedAcc(prev => (prev === name ? null : name));
                  }
                }}
                wrapperStyle={{ cursor: 'pointer', paddingTop: 8, fontSize: 12 }}
              />
              {crnaStats.map(stat => {
                const isDimmed = highlightedAcc && highlightedAcc !== stat.name;
                const isHighlighted = highlightedAcc === stat.name;
                return (
                  <Line
                    key={stat.acc}
                    type="monotone"
                    dataKey={stat.name}
                    stroke={stat.color}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                    strokeWidth={isHighlighted ? 3 : 2}
                    opacity={isDimmed ? 0.15 : 1}
                    strokeOpacity={isDimmed ? 0.15 : 1}
                  />
                );
              })}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};

export default View5;
