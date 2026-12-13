import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell
} from 'recharts';
import { getAnnualSeries, getLastCompleteWeek, computeAnnualKPIs, getDataIsoYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return value.toLocaleString('fr-FR');
};

// Couleurs de l'écartogramme
const COLOR_BETTER = 'var(--status-positive)'; // vert : N sous N-1 (mieux)
const COLOR_WORSE = 'var(--status-negative)';  // rouge : N au-dessus de N-1 (moins bien)

// Tooltip pour l'écartogramme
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
      <div className="tooltip-title">
        Semaine {data.week}
      </div>
      <div className="grid-2-auto">
        <span className="text-accent-amber font-medium">{currentYear}</span>
        <span className="text-right tabular-nums">
          {data.delayN !== null ? `${data.delayN.toFixed(2)} min` : 'N/A'}
        </span>
        <span className="text-accent-cyan font-medium">{previousYear}</span>
        <span className="text-right tabular-nums" style={{ opacity: 0.8 }}>
          {data.delayN1 !== null ? `${data.delayN1.toFixed(2)} min` : 'N/A'}
        </span>
        <div className="divider-y" style={{ gridColumn: 'span 2' }} />
        <span className="font-semibold" style={{ color }}>Écart</span>
        <span className="text-right font-bold tabular-nums" style={{ color }}>
          {data.gapPct >= 0 ? '+' : ''}{data.gapPct.toFixed(1)}%
        </span>
      </div>
      <div className="mt-2 text-xs font-medium" style={{ color }}>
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
    delaysByCause: { capacityStaffing, weather, other, disruption },
  } = getAnnualSeries(data);

  const lastWeekWithData = getLastCompleteWeek(data);

  // ─── Données de l'écartogramme ───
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

  // Bornes Y symétriques autour de 0
  const maxAbs = Math.max(
    10,
    ...gapData.map(d => Math.abs(d.gapPct || 0))
  );
  const yBound = Math.ceil(maxAbs / 10) * 10;

  // Stats utiles pour les points clés
  const goodWeeksCount = gapData.filter(d => d.gapPct !== null && d.gapPct <= 0).length;
  const badWeeksCount = gapData.filter(d => d.gapPct !== null && d.gapPct > 0).length;
  const totalWeeks = goodWeeksCount + badWeeksCount;

  const kpis = useMemo(() => {
    return computeAnnualKPIs(data, lastWeekWithData);
  }, [data, lastWeekWithData]);

  const causesBreakdown = useMemo(() => {
    const causes = [
      { key: 'Capacity / Staffing', value: capacityStaffing.slice(0, lastWeekWithData).reduce((a, b) => a + (b || 0), 0), color: CAUSE_COLORS.capacity },
      { key: 'Weather', value: weather.slice(0, lastWeekWithData).reduce((a, b) => a + (b || 0), 0), color: CAUSE_COLORS.weather },
      { key: 'Other', value: other.slice(0, lastWeekWithData).reduce((a, b) => a + (b || 0), 0), color: CAUSE_COLORS.other },
      { key: 'Disruption', value: disruption.slice(0, lastWeekWithData).reduce((a, b) => a + (b || 0), 0), color: CAUSE_COLORS.disruption },
    ];
    const total = causes.reduce((sum, c) => sum + c.value, 0) || 1;
    return [...causes]
      .sort((a, b) => b.value - a.value)
      .map(c => ({ ...c, pct: (c.value / total) * 100 }));
  }, [capacityStaffing, weather, other, disruption, lastWeekWithData]);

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
    if (validDelays.length < 4 || kpis.avgDelay <= 0) return null;
    const last4 = validDelays.slice(-4);
    const recentAvg = last4.reduce((sum, d) => sum + (d.delayN ?? 0), 0) / 4;
    const deltaPct = ((recentAvg - kpis.avgDelay) / kpis.avgDelay) * 100;
    return { recentAvg, deltaPct };
  }, [gapData, kpis.avgDelay]);

  const dominantCause = causesBreakdown[0];
  const goodPct = totalWeeks > 0 ? (goodWeeksCount / totalWeeks) * 100 : 0;

  const trafficDelaySentence = (() => {
    const flightsAbs = Math.abs(kpis.flightsPct).toFixed(2);
    const vols = formatNumber(kpis.flights);
    const avg = kpis.avgDelay.toFixed(2);
    if (kpis.flightsPct >= 0 && kpis.avgDelayPct < 0) {
      return `Malgré un trafic en hausse de +${flightsAbs}% (${vols} vols), le délai moyen recule à ${avg} min/vol.`;
    }
    if (kpis.flightsPct >= 0 && kpis.avgDelayPct >= 0) {
      return `Porté par un trafic en hausse de +${flightsAbs}% (${vols} vols), le délai moyen atteint ${avg} min/vol.`;
    }
    if (kpis.avgDelayPct < 0) {
      return `Avec un trafic en retrait de ${flightsAbs}% (${vols} vols), le délai moyen baisse à ${avg} min/vol.`;
    }
    return `Malgré un trafic en retrait de ${flightsAbs}% (${vols} vols), le délai moyen monte à ${avg} min/vol.`;
  })();

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
      return () => clearTimeout(timer);
    }
  }, [isActive]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Écartogramme */}
        <div className="theme-card p-5 rounded-lg lg:col-span-2">
          <div className="flex justify-between items-start mb-4 flex-wrap gap-2">
            <div>
              <h3 className="text-base font-semibold text-primary">
                Écart de Délai Moyen / Vol : Semaine par Semaine
              </h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Écart (%) de {currentYear} par rapport à {previousYear}
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs theme-text-secondary">
              <button
                type="button"
                onClick={() => toggleGroup('better')}
                aria-pressed={!hiddenGroups.has('better')}
                className={`legend-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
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
                className={`legend-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  hiddenGroups.has('worse') ? 'legend-btn-hidden' : ''
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_WORSE }} />
                <span>Moins bien</span>
              </button>
            </div>
          </div>

          <div style={{ width: '100%', height: isMobile ? 280 : 380 }}>
            <ResponsiveContainer>
              <BarChart data={gapData} margin={{ top: 10, right: isMobile ? 8 : 16, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="week"
                  stroke="var(--text-muted)"
                  type="category"
                  domain={[1, lastWeekWithData]}
                  ticks={Array.from({ length: lastWeekWithData }, (_, i) => i + 1)}
                  interval={Math.max(0, Math.floor(lastWeekWithData / (isMobile ? 8 : 15)) - 1)}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)' }}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  domain={[-yBound, yBound]}
                  ticks={[-yBound, -yBound / 2, 0, yBound / 2, yBound]}
                  tickFormatter={(v) => `${v}%`}
                  width={isMobile ? 40 : 50}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<GapTooltip />} cursor={{ fill: 'var(--bg-hover)' }} />
                <ReferenceLine y={0} stroke="var(--border-color)" strokeWidth={1.5} />

                <Bar dataKey="gapPct" radius={[4, 4, 0, 0]} maxBarSize={24}>
                  {gapData.map((entry, index) => {
                    const isBetter = (entry.gapPct ?? 0) <= 0;
                    const isDimmed = hiddenGroups.has(isBetter ? 'better' : 'worse');
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isBetter ? COLOR_BETTER : COLOR_WORSE}
                        fillOpacity={isDimmed ? 0.08 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Bandeau récap */}
          {totalWeeks > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs"
              style={{ color: 'var(--text-secondary)' }}>
              <span>
                <strong style={{ color: COLOR_BETTER }}>{goodWeeksCount}</strong> semaines meilleures
              </span>
              <span>
                <strong style={{ color: COLOR_WORSE }}>{badWeeksCount}</strong> semaines moins bonnes
              </span>
              <span>
                Soit <strong className="text-primary">
                  {((goodWeeksCount / totalWeeks) * 100).toFixed(0)}%
                </strong> de semaines en amélioration
              </span>
            </div>
          )}
        </div>

        {/* Carte "Points Clés" */}
        <div className="theme-card p-5 rounded-lg flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold mb-4 flex items-center gap-2 text-primary">
              <svg className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Points Clés
            </h3>

            <ul className="divide-y text-sm" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              {/* 1. Trafic & délai contextuel */}
              <li className="py-3 first:pt-0 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <svg className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-cyan)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  <span className="leading-snug">{trafficDelaySentence}</span>
                </div>
                <span
                  className="status-pill shrink-0"
                  style={{
                    color: kpis.avgDelayPct < 0 ? COLOR_BETTER : COLOR_WORSE,
                    backgroundColor: kpis.avgDelayPct < 0 ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
                  }}
                >
                  {kpis.avgDelayPct >= 0 ? '+' : ''}{kpis.avgDelayPct.toFixed(1)}%
                </span>
              </li>

              {/* 2. Régularité hebdomadaire */}
              {totalWeeks > 0 && (
                <li className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <svg className="w-4 h-4 shrink-0 mt-0.5" style={{ color: COLOR_BETTER }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="leading-snug">
                      <strong className="text-primary">{goodWeeksCount}</strong> semaines sur {totalWeeks} affichent un délai meilleur qu’en {previousYear}.
                    </span>
                  </div>
                  <span
                    className="status-pill shrink-0"
                    style={{
                      color: goodPct >= 50 ? COLOR_BETTER : COLOR_WORSE,
                      backgroundColor: goodPct >= 50 ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
                    }}
                  >
                    {goodPct.toFixed(0)}%
                  </span>
                </li>
              )}

              {/* 3. Dynamique récente (4 dernières semaines) */}
              {recentTrend && (
                <li className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <svg className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-amber)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="leading-snug">
                      Sur les 4 dernières semaines, le délai moyen ({recentTrend.recentAvg.toFixed(2)} min/vol){' '}
                      {Math.abs(recentTrend.deltaPct) < 5
                        ? 'reste proche de'
                        : recentTrend.deltaPct < 0
                          ? 's’améliore par rapport à'
                          : 'se tend par rapport à'}{' '}
                      la moyenne annuelle.
                    </span>
                  </div>
                  <span
                    className="status-pill shrink-0"
                    style={{
                      color: recentTrend.deltaPct <= 0 ? COLOR_BETTER : COLOR_WORSE,
                      backgroundColor: recentTrend.deltaPct <= 0 ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
                    }}
                  >
                    {recentTrend.deltaPct >= 0 ? '+' : ''}{recentTrend.deltaPct.toFixed(0)}%
                  </span>
                </li>
              )}

              {/* 4. Semaines extrêmes */}
              {bestWeek && worstWeek && (
                <li className="py-3 flex items-start gap-2.5">
                  <svg className="w-4 h-4 shrink-0 mt-0.5 theme-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                  </svg>
                  <span className="leading-snug">
                    Meilleure performance en{' '}
                    <strong className="tabular-nums" style={{ color: COLOR_BETTER }}>
                      S{bestWeek.week} ({(bestWeek.gapPct ?? 0) > 0 ? '+' : ''}{(bestWeek.gapPct ?? 0).toFixed(1)}%)
                    </strong>,
                    semaine la plus tendue en{' '}
                    <strong className="tabular-nums" style={{ color: COLOR_WORSE }}>
                      S{worstWeek.week} ({(worstWeek.gapPct ?? 0) > 0 ? '+' : ''}{(worstWeek.gapPct ?? 0).toFixed(1)}%)
                    </strong>.
                  </span>
                </li>
              )}

              {/* 5. Cause principale */}
              <li className="py-3 last:pb-0 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <svg className="w-4 h-4 shrink-0 mt-0.5" style={{ color: dominantCause.color }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                  </svg>
                  <span className="leading-snug">
                    <strong style={{ color: dominantCause.color }}>{dominantCause.key}</strong> concentre la plus grande part des retards en {currentYear}.
                  </span>
                </div>
                <span
                  className="status-pill shrink-0"
                  style={{
                    color: dominantCause.color,
                    backgroundColor: 'var(--bg-card-alt)',
                  }}
                >
                  {dominantCause.pct.toFixed(0)}%
                </span>
              </li>
            </ul>
          </div>

          {/* Barre compacte de répartition des 4 causes */}
          <div className="pt-3 border-t theme-border">
            <div className="h-2 rounded-full overflow-hidden flex gap-px mb-2" style={{ backgroundColor: 'var(--bg-card-alt)' }}>
              {causesBreakdown.map(c => (
                <div
                  key={c.key}
                  style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                  title={`${c.key} : ${c.pct.toFixed(1)}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs theme-text-muted tabular-nums">
              {causesBreakdown.map(c => (
                <span key={c.key} className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  <span>{c.key === 'Capacity / Staffing' ? 'Capacity' : c.key}</span>
                  <strong className="text-primary">{c.pct.toFixed(0)}%</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default View1;