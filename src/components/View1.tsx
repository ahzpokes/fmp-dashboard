import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell,
} from 'recharts';
import {
  computeDailyAnnualKPIs,
  getAnnualSeries,
  getDataIsoYear,
  getLastCompleteWeek,
  type AccData,
} from '../utils/dataHelpers';
import { CAUSE_COLORS } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return value.toLocaleString('fr-FR');
};

const formatShortDate = (dateStr: string): string => {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
};

const COLOR_BETTER = 'var(--status-positive)';
const COLOR_WORSE = 'var(--status-negative)';

interface GapTooltipProps {
  active?: boolean;
  payload?: any[];
}

const GapTooltip = ({ active, payload }: GapTooltipProps) => {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;

  if (data.gapPct === null || data.gapPct === undefined) return null;

  const isBetter = data.gapPct <= 0;
  const color = isBetter ? COLOR_BETTER : COLOR_WORSE;
  const currentYear = data.currentYear ?? new Date().getFullYear();
  const previousYear = currentYear - 1;

  return (
    <div className="tooltip">
      <div className="tooltip-title font-mono">
        Semaine {data.week}
      </div>
      <div className="grid-2-auto">
        <span className="font-medium" style={{ color: COLOR_BETTER }}>{currentYear}</span>
        <span className="text-right font-mono tabular-nums">
          {data.delayN !== null ? `${data.delayN.toFixed(2)} min` : 'N/A'}
        </span>
        <span className="theme-text-secondary font-medium">{previousYear}</span>
        <span className="text-right font-mono tabular-nums" style={{ opacity: 0.8 }}>
          {data.delayN1 !== null ? `${data.delayN1.toFixed(2)} min` : 'N/A'}
        </span>
        <div className="divider-y" style={{ gridColumn: 'span 2' }} />
        <span className="font-semibold" style={{ color }}>Écart</span>
        <span className="text-right font-mono font-bold tabular-nums" style={{ color }}>
          {data.gapPct >= 0 ? '+' : ''}{data.gapPct.toFixed(1)}%
        </span>
      </div>
      <div className="mt-2 text-xs font-semibold" style={{ color }}>
        {isBetter ? `Mieux que ${previousYear}` : `Moins bien que ${previousYear}`}
      </div>
    </div>
  );
};

interface View1Props {
  data: AccData;
  isActive?: boolean;
}

const View1 = ({ data, isActive }: View1Props) => {
  const isMobile = useIsMobile();
  const [hiddenGroups, setHiddenGroups] = useState<Set<'better' | 'worse'>>(new Set());
  const toggleGroup = (group: 'better' | 'worse') => {
    setHiddenGroups(prev => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const currentYear = getDataIsoYear(data);
  const previousYear = currentYear - 1;

  const {
    weeks,
    flights,
    flightsPrev,
    delaysPerFlight,
    delaysPerFlightPrev,
  } = getAnnualSeries(data);

  const lastWeekWithData = getLastCompleteWeek(data);

  const gapData = useMemo(() => {
    return weeks
      .map((w, idx) => {
        const hasFlights = (flights[idx] || 0) > 0;
        const hasFlightsPrev = (flightsPrev[idx] || 0) > 0;
        const dN = hasFlights ? delaysPerFlight[idx] : null;
        const dN1 = hasFlightsPrev ? delaysPerFlightPrev[idx] : null;

        let gapPct = null;
        if (dN !== null && dN1 !== null && dN1 > 0) {
          gapPct = ((dN - dN1) / dN1) * 100;
        }

        return {
          week: w,
          delayN: dN,
          delayN1: dN1,
          gapPct,
          currentYear,
        };
      })
      .filter(d => d.week <= lastWeekWithData);
  }, [weeks, flights, flightsPrev, delaysPerFlight, delaysPerFlightPrev, lastWeekWithData, currentYear]);

  const maxAbs = Math.max(
    10,
    ...gapData.map(d => Math.abs(d.gapPct || 0))
  );
  const yBound = Math.ceil(maxAbs / 10) * 10;

  const goodWeeksCount = gapData.filter(d => d.gapPct !== null && d.gapPct <= 0).length;
  const badWeeksCount = gapData.filter(d => d.gapPct !== null && d.gapPct > 0).length;
  const totalWeeks = goodWeeksCount + badWeeksCount;

  const dailyKpis = useMemo(() => computeDailyAnnualKPIs(data), [data]);

  const causesBreakdown = useMemo(() => {
    const causes = [
      { key: 'Capacity / Staffing', shortLabel: 'Capacity', value: dailyKpis.causes.capacity, color: CAUSE_COLORS.capacity },
      { key: 'Weather', shortLabel: 'Weather', value: dailyKpis.causes.weather, color: CAUSE_COLORS.weather },
      { key: 'Other', shortLabel: 'Other', value: dailyKpis.causes.other, color: CAUSE_COLORS.other },
      { key: 'Disruption', shortLabel: 'Disruption', value: dailyKpis.causes.disruption, color: CAUSE_COLORS.disruption },
    ];
    const total = causes.reduce((sum, c) => sum + c.value, 0) || 1;
    return [...causes]
      .sort((a, b) => b.value - a.value)
      .map(c => ({ ...c, pct: (c.value / total) * 100 }));
  }, [dailyKpis]);

  const { recordFlightsDay, worstDelayDay } = useMemo(() => {
    const weekly = data.weekly || {};
    let maxFlights: { date: string; flights: number } | null = null;
    let maxAvgDelay: { date: string; avgDelay: number; flights: number } | null = null;

    for (const wkKey of Object.keys(weekly)) {
      const wk = weekly[wkKey];
      if (!wk) continue;

      for (let d = 0; d < 7; d++) {
        const dateStr = wk.dates?.[d] || '';
        const f = Math.round(wk.flights?.[d] || 0);
        if (!dateStr || f <= 0) continue;

        const cap = Math.round(wk.delays?.capacityStaffing?.[d] || 0);
        const wea = Math.round(wk.delays?.weather?.[d] || 0);
        const oth = Math.round(wk.delays?.other?.[d] || 0);
        const dis = Math.round(wk.delays?.disruption?.[d] || 0);
        const delay = Math.round(wk.delays?.total?.[d] ?? (cap + wea + oth + dis));
        const avg = delay / f;

        if (!maxFlights || f > maxFlights.flights) {
          maxFlights = { date: dateStr, flights: f };
        }
        if (
          !maxAvgDelay ||
          avg > maxAvgDelay.avgDelay ||
          (avg === maxAvgDelay.avgDelay && f > maxAvgDelay.flights)
        ) {
          maxAvgDelay = { date: dateStr, avgDelay: avg, flights: f };
        }
      }
    }

    return { recordFlightsDay: maxFlights, worstDelayDay: maxAvgDelay };
  }, [data]);

  const { bestWeek, worstWeek } = useMemo(() => {
    const valid = gapData.filter(d => d.gapPct !== null);
    if (valid.length === 0) return { bestWeek: null, worstWeek: null };
    let best = valid[0];
    let worst = valid[0];
    for (const d of valid) {
      if ((d.gapPct ?? 0) < (best.gapPct ?? 0)) best = d;
      if ((d.gapPct ?? 0) > (worst.gapPct ?? 0)) worst = d;
    }
    return { bestWeek: best, worstWeek: worst };
  }, [gapData]);

  const recentTrend = useMemo(() => {
    const validDelays = gapData.filter(d => d.delayN !== null);
    if (validDelays.length < 4 || dailyKpis.avgDelay <= 0) return null;
    const last4 = validDelays.slice(-4);
    const recentAvg = last4.reduce((sum, d) => sum + (d.delayN ?? 0), 0) / 4;
    const deltaPct = ((recentAvg - dailyKpis.avgDelay) / dailyKpis.avgDelay) * 100;
    return { recentAvg, deltaPct };
  }, [gapData, dailyKpis.avgDelay]);

  const dominantCause = causesBreakdown[0];
  const goodPct = totalWeeks > 0 ? (goodWeeksCount / totalWeeks) * 100 : 0;

  const trafficDelaySentence = (() => {
    const flightsAbs = Math.abs(dailyKpis.flightsPct).toFixed(2);
    const flightsSign = dailyKpis.flightsPct >= 0 ? '+' : '-';
    const vols = formatNumber(dailyKpis.flights);
    const avg = dailyKpis.avgDelay.toFixed(2);
    if (dailyKpis.flightsPct >= 0 && dailyKpis.avgDelayPct < 0) {
      return `Trafic en hausse (${flightsSign}${flightsAbs}%, ${vols} vols), délai moyen en recul à ${avg} min/vol.`;
    }
    if (dailyKpis.flightsPct >= 0 && dailyKpis.avgDelayPct >= 0) {
      return `Trafic en hausse (${flightsSign}${flightsAbs}%, ${vols} vols), délai moyen à ${avg} min/vol.`;
    }
    if (dailyKpis.avgDelayPct < 0) {
      return `Trafic en retrait (-${flightsAbs}%, ${vols} vols), délai moyen en baisse à ${avg} min/vol.`;
    }
    return `Malgré un trafic en retrait (-${flightsAbs}%, ${vols} vols), le délai moyen atteint ${avg} min/vol.`;
  })();

  const signalsCount =
    2 + (recordFlightsDay && worstDelayDay ? 1 : 0) + (recentTrend ? 1 : 0) + (bestWeek && worstWeek ? 1 : 0);

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
      return () => clearTimeout(timer);
    }
  }, [isActive]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 sm:gap-6">
      {/* Colonne gauche (7 cols) : Écartogramme hebdomadaire */}
      <section className="lg:col-span-7 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
        <header className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              Écart de Délai Moyen / Vol : Semaine par Semaine
            </h2>
            <p className="text-xs sm:text-[13px] mt-0.5 theme-text-secondary">
              Écart (%) de {currentYear} par rapport à {previousYear}
            </p>
          </div>
          <div className="flex items-center gap-1 text-xs theme-text-secondary">
            <button
              type="button"
              onClick={() => toggleGroup('better')}
              aria-pressed={!hiddenGroups.has('better')}
              className={`legend-btn focus:outline-none ${
                hiddenGroups.has('better') ? 'legend-btn-hidden' : ''
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_BETTER }} />
              <span>Mieux que {previousYear}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleGroup('worse')}
              aria-pressed={!hiddenGroups.has('worse')}
              className={`legend-btn focus:outline-none ${
                hiddenGroups.has('worse') ? 'legend-btn-hidden' : ''
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_WORSE }} />
              <span>Moins bien</span>
            </button>
          </div>
        </header>

        <div style={{ width: '100%', height: isMobile ? 250 : 340 }}>
          <ResponsiveContainer>
            <BarChart data={gapData} margin={{ top: 10, right: isMobile ? 6 : 14, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="week"
                stroke="var(--text-muted)"
                type="category"
                domain={[1, lastWeekWithData]}
                ticks={Array.from({ length: lastWeekWithData }, (_, i) => i + 1)}
                tickFormatter={(v) => `S${v}`}
                interval={Math.max(0, Math.floor(lastWeekWithData / (isMobile ? 7 : 10)) - 1)}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={{ stroke: 'var(--outline-strong)' }}
              />
              <YAxis
                stroke="var(--text-muted)"
                domain={[-yBound, yBound]}
                ticks={[-yBound, -yBound / 2, 0, yBound / 2, yBound]}
                tickFormatter={(v) => `${v}%`}
                width={isMobile ? 42 : 50}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<GapTooltip />} cursor={{ fill: 'var(--bg-hover)' }} />
              <ReferenceLine y={0} stroke="var(--outline-strong)" strokeWidth={1.2} />

              <Bar dataKey="gapPct" radius={[3, 3, 0, 0]} maxBarSize={20}>
                {gapData.map((entry, index) => {
                  const isBetter = (entry.gapPct ?? 0) <= 0;
                  const isDimmed = hiddenGroups.has(isBetter ? 'better' : 'worse');
                  return (
                    <Cell
                      key={`cell-${index}`}
                      fill={isBetter ? COLOR_BETTER : COLOR_WORSE}
                      fillOpacity={isDimmed ? 0.1 : 1}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {totalWeeks > 0 && (
          <footer className="border-t theme-border pt-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
            <div className="flex items-center gap-4 sm:gap-6 tabular-nums">
              <span className="theme-text-secondary">
                <strong className="font-semibold" style={{ color: COLOR_BETTER }}>{goodWeeksCount}</strong> semaines meilleures
              </span>
              <span className="theme-text-secondary">
                <strong className="font-semibold" style={{ color: COLOR_WORSE }}>{badWeeksCount}</strong> moins bonnes
              </span>
            </div>
            <span className="font-semibold text-primary tabular-nums">
              Soit <strong style={{ color: COLOR_BETTER }}>{goodPct.toFixed(0)}%</strong> en amélioration
            </span>
          </footer>
        )}
      </section>

      {/* Colonne droite (5 cols) : Points Clés + Répartition des causes */}
      <section className="lg:col-span-5 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
        <div className="flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ color: 'var(--accent-amber)' }}
                aria-hidden="true"
              >
                insights
              </span>
              <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
                Points Clés
              </h2>
            </div>
            <span className="font-mono text-xs theme-text-muted tabular-nums">
              {signalsCount} signaux
            </span>
          </header>

          <ul className="flex flex-col gap-2 text-xs sm:text-[13px]">
            {/* 1. Trafic & délai */}
            <li
              className="flex items-center justify-between gap-3 p-2.5 rounded-[8px]"
              style={{ backgroundColor: 'var(--bg-card-alt)' }}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                  style={{ color: dailyKpis.avgDelayPct <= 0 ? COLOR_BETTER : COLOR_WORSE }}
                  aria-hidden="true"
                >
                  {dailyKpis.avgDelayPct <= 0 ? 'trending_down' : 'trending_up'}
                </span>
                <span className="leading-snug text-primary">{trafficDelaySentence}</span>
              </div>
              <span
                className="px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0"
                style={{
                  color: dailyKpis.avgDelayPct <= 0 ? 'var(--status-positive-fg)' : 'var(--status-negative-fg)',
                  backgroundColor: dailyKpis.avgDelayPct <= 0 ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
                }}
              >
                {dailyKpis.avgDelayPct >= 0 ? '+' : ''}{dailyKpis.avgDelayPct.toFixed(1)}%
              </span>
            </li>

            {/* 2. Records journaliers (nb de vols + pic de délai moyen/vol) */}
            {recordFlightsDay && worstDelayDay && (
              <li
                className="flex items-center justify-between gap-3 p-2.5 rounded-[8px]"
                style={{ backgroundColor: 'var(--bg-card-alt)' }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                    style={{ color: 'var(--accent-cyan)' }}
                    aria-hidden="true"
                  >
                    workspace_premium
                  </span>
                  <span className="leading-snug text-primary">
                    Record de vols le{' '}
                    <strong className="font-mono tabular-nums" style={{ color: 'var(--accent-cyan)' }}>
                      {formatShortDate(recordFlightsDay.date)} ({formatNumber(recordFlightsDay.flights)})
                    </strong>
                    , pic de délai/vol le{' '}
                    <strong className="font-mono tabular-nums" style={{ color: COLOR_WORSE }}>
                      {formatShortDate(worstDelayDay.date)} ({worstDelayDay.avgDelay.toFixed(2)} min/vol)
                    </strong>.
                  </span>
                </div>
              </li>
            )}

            {/* 3. Dynamique récente */}
            {recentTrend && (
              <li
                className="flex items-center justify-between gap-3 p-2.5 rounded-[8px]"
                style={{ backgroundColor: 'var(--bg-card-alt)' }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                    style={{ color: recentTrend.deltaPct <= 0 ? COLOR_BETTER : COLOR_WORSE }}
                    aria-hidden="true"
                  >
                    schedule
                  </span>
                  <span className="leading-snug text-primary">
                    Sur les 4 dernières semaines, le délai moyen (<strong className="font-semibold">{recentTrend.recentAvg.toFixed(2)} min/vol</strong>){' '}
                    {Math.abs(recentTrend.deltaPct) < 5
                      ? 'reste proche de la moyenne annuelle.'
                      : recentTrend.deltaPct < 0
                        ? 's’améliore nettement.'
                        : 'se tend par rapport à la moyenne.'}
                  </span>
                </div>
                <span
                  className="px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0"
                  style={{
                    color: recentTrend.deltaPct <= 0 ? 'var(--status-positive-fg)' : 'var(--status-negative-fg)',
                    backgroundColor: recentTrend.deltaPct <= 0 ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
                  }}
                >
                  {recentTrend.deltaPct >= 0 ? '+' : ''}{recentTrend.deltaPct.toFixed(0)}%
                </span>
              </li>
            )}

            {/* 4. Semaines extrêmes */}
            {bestWeek && worstWeek && (
              <li
                className="flex items-center justify-between gap-3 p-2.5 rounded-[8px]"
                style={{ backgroundColor: 'var(--bg-card-alt)' }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                    style={{ color: COLOR_WORSE }}
                    aria-hidden="true"
                  >
                    swap_vert
                  </span>
                  <span className="leading-snug text-primary">
                    Meilleure perf. en{' '}
                    <strong className="font-mono tabular-nums" style={{ color: COLOR_BETTER }}>
                      S{bestWeek.week} ({(bestWeek.gapPct ?? 0) > 0 ? '+' : ''}{(bestWeek.gapPct ?? 0).toFixed(1)}%)
                    </strong>
                    , pic en{' '}
                    <strong className="font-mono tabular-nums" style={{ color: COLOR_WORSE }}>
                      S{worstWeek.week} ({(worstWeek.gapPct ?? 0) > 0 ? '+' : ''}{(worstWeek.gapPct ?? 0).toFixed(1)}%)
                    </strong>.
                  </span>
                </div>
              </li>
            )}

            {/* 5. Cause dominante */}
            <li
              className="flex items-center justify-between gap-3 p-2.5 rounded-[8px]"
              style={{ backgroundColor: 'var(--bg-card-alt)' }}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                  style={{ color: dominantCause.color }}
                  aria-hidden="true"
                >
                  donut_large
                </span>
                <span className="leading-snug text-primary">
                  <strong style={{ color: dominantCause.color }}>{dominantCause.key}</strong> concentre la plus grande part des retards en {currentYear}.
                </span>
              </div>
              <span
                className="px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0"
                style={{
                  color: 'var(--badge-info-fg)',
                  backgroundColor: 'var(--badge-info-bg)',
                }}
              >
                {dominantCause.pct.toFixed(0)}%
              </span>
            </li>
          </ul>
        </div>

        {/* Répartition des causes (cumul journalier à date) */}
        <div className="border-t theme-border pt-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-primary">
              Répartition des causes ({currentYear})
            </span>
            <span className="font-mono text-xs theme-text-muted tabular-nums">100%</span>
          </div>

          <div
            className="w-full h-3 rounded-full overflow-hidden flex gap-0.5"
            style={{ backgroundColor: 'var(--bg-container-high)' }}
          >
            {causesBreakdown.map(c => (
              <div
                key={c.key}
                style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                title={`${c.key} : ${c.pct.toFixed(1)}%`}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            {causesBreakdown.map(c => (
              <div
                key={c.key}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px]"
                style={{ backgroundColor: 'var(--bg-card-alt)' }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  <span className="text-xs sm:text-[13px] text-primary truncate">{c.shortLabel}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-primary tabular-nums ml-1">
                  {c.pct.toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default View1;
