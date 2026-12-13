import { useMemo, useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Line
} from 'recharts';
import { getLastCompleteWeek, getDataIsoYear, type AccData } from '../utils/dataHelpers';
import { FRENCH_ACC } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';

// Palette stable pour identifier chaque CRNA (partagée entre les 2 graphiques)
const CRNA_COLORS: Record<string, string> = {
  'BREST': '#00b4d8',
  'BORDEAUX': '#f59e0b',
  'MARSEILLE': '#8b5cf6',
  'REIMS': '#10b981',
  'PARIS': '#ef4444',
};

// Couleurs neutres pour la comparaison N / N-1
const COLOR_N = '#3b82f6';      // bleu vif : année en cours
const COLOR_N1 = '#93c5fd';     // bleu clair : année précédente

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return value.toLocaleString('fr-FR');
};

const formatCompact = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return value.toString();
};

// ─── Tick personnalisé pour l'axe X (libellés colorés par CRNA) ───
interface ColoredCrnaTickProps {
  x?: number;
  y?: number;
  payload?: { value: string };
}

const ColoredCrnaTick = ({ x = 0, y = 0, payload }: ColoredCrnaTickProps) => {
  if (!payload) return null;
  const color = CRNA_COLORS[payload.value] || 'var(--text-muted)';
  return (
    <text
      x={x}
      y={y + 14}
      textAnchor="middle"
      fill={color}
      fontSize={12}
      fontWeight={700}
    >
      {payload.value}
    </text>
  );
};

const ColoredCrnaYTick = ({ x = 0, y = 0, payload }: ColoredCrnaTickProps) => {
  if (!payload) return null;
  const color = CRNA_COLORS[payload.value] || 'var(--text-muted)';
  return (
    <text
      x={x - 6}
      y={y + 4}
      textAnchor="end"
      fill={color}
      fontSize={11}
      fontWeight={700}
    >
      {payload.value}
    </text>
  );
};

// ─── Tooltip du graphique délai moyen ───
interface DelayBarTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  currentYear: number;
}

const DelayBarTooltip = ({ active, payload, label, currentYear }: DelayBarTooltipProps) => {
  if (!active || !payload || !payload.length) return null;
  const previousYear = currentYear - 1;

  const valueMap: Record<string, number> = {};
  payload.forEach(entry => { valueMap[entry.dataKey] = entry.value; });

  const valN = valueMap[`delayAvg_${currentYear}`] ?? 0;
  const valN1 = valueMap[`delayAvg_${previousYear}`] ?? 0;
  const gap = valN1 > 0 ? ((valN - valN1) / valN1) * 100 : 0;
  const isBetter = gap <= 0;
  const gapColor = isBetter ? 'var(--status-positive)' : 'var(--status-negative)';

  return (
    <div className="tooltip">
      <div className="tooltip-title" style={{
        color: (label && CRNA_COLORS[label]) || 'var(--text-primary)',
      }}>
        {label}
      </div>
      <div className="grid-2-auto" style={{ gap: '4px 12px' }}>
        <span className="font-medium" style={{ color: COLOR_N }}>{currentYear}</span>
        <span className="text-right tabular-nums">
          {valN.toFixed(2)} min/vol
        </span>
        <span className="font-medium" style={{ color: COLOR_N1 }}>{previousYear}</span>
        <span className="text-right tabular-nums" style={{ opacity: 0.8 }}>
          {valN1.toFixed(2)} min/vol
        </span>
        <div className="divider-y" style={{ gridColumn: 'span 2' }} />
        <span className="font-semibold" style={{ color: gapColor }}>Écart</span>
        <span className="text-right font-bold tabular-nums" style={{ color: gapColor }}>
          {gap >= 0 ? '+' : ''}{gap.toFixed(1)}%
        </span>
      </div>
    </div>
  );
};

// ─── Tooltip du graphique vols ───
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
      <div className="tooltip-title">
        Semaine {label}
      </div>
      {sorted.map((entry, i) => (
        <div key={i} className="grid-2-auto my-0.5" style={{ gap: 8 }}>
          <span className="flex items-center gap-1.5 font-medium" style={{ color: entry.color }}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="text-right tabular-nums">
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
  flightsArr: number[];
  flightsPrevArr: number[];
}

interface View5Props {
  data: Record<string, AccData>;
  isActive?: boolean;
}

const View5 = ({ data, isActive }: View5Props) => {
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

  // ─── Dernière semaine commune ───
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

  // ─── Stats par CRNA (délai moyen + vols) ───
  const crnaStats = useMemo<CrnaStat[]>(() => {
    return FRENCH_ACC.map((acc): CrnaStat | null => {
      const accData = data[acc];
      if (!accData?.annual) return null;
      const annual = accData.annual;

      const totalDelayN = (annual.delays?.total || [])
        .slice(0, lastWeekWithData)
        .reduce((a, b) => a + (b || 0), 0);

      const totalDelayN1 = (annual.delaysPreviousYear?.total || [])
        .slice(0, lastWeekWithData)
        .reduce((a, b) => a + (b || 0), 0);

      const flightsArr = annual.flights || [];
      const flightsPrevArr = annual.flightsPreviousYear || [];

      const cumulVolsN = flightsArr
        .slice(0, lastWeekWithData)
        .reduce((sum, val) => sum + Math.round(val || 0), 0);

      const cumulVolsN1 = flightsPrevArr
        .slice(0, lastWeekWithData)
        .reduce((sum, val) => sum + Math.round(val || 0), 0);

      const delayAvgN = cumulVolsN > 0 ? totalDelayN / cumulVolsN : 0;
      const delayAvgN1 = cumulVolsN1 > 0 ? totalDelayN1 / cumulVolsN1 : 0;

      const gapDelayAvgPct = delayAvgN1 > 0
        ? ((delayAvgN - delayAvgN1) / delayAvgN1) * 100
        : 0;

      const evolVolsPct = cumulVolsN1 > 0
        ? ((cumulVolsN - cumulVolsN1) / cumulVolsN1) * 100
        : 0;

      return {
        acc,
        name: acc.replace(' ACC', ''),
        color: CRNA_COLORS[acc.replace(' ACC', '')] || '#888',
        totalDelayN,
        totalDelayN1,
        cumulVolsN,
        cumulVolsN1,
        delayAvgN,
        delayAvgN1,
        gapDelayAvgPct,
        evolVolsPct,
        flightsArr,
        flightsPrevArr,
      };
    }).filter((stat): stat is CrnaStat => stat !== null);
  }, [data, lastWeekWithData]);

  // ─── Données graphique délai moyen ───
  const delayChartData = useMemo(() => {
    return crnaStats.map(stat => ({
      name: stat.name,
      [`delayAvg_${currentYear}`]: Number(stat.delayAvgN.toFixed(2)),
      [`delayAvg_${previousYear}`]: Number(stat.delayAvgN1.toFixed(2)),
    }));
  }, [crnaStats, currentYear, previousYear]);

  const delayYMax = useMemo(() => {
    const max = Math.max(
      0,
      ...delayChartData.map(d => Math.max(
        Number(d[`delayAvg_${currentYear}`]) || 0,
        Number(d[`delayAvg_${previousYear}`]) || 0
      ))
    );
    return Math.ceil(max * 1.15 * 10) / 10 || 1;
  }, [delayChartData, currentYear, previousYear]);

  // ─── Données graphique vols ───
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
    let max = 1, min = Infinity;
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

  // ─── Classement par délai moyen ───
  const rankedKPIs = useMemo(() => {
    const ranked = [...crnaStats].sort((a, b) => a.delayAvgN - b.delayAvgN);
    return ranked.map((stat, idx) => ({ ...stat, rank: idx + 1 }));
  }, [crnaStats]);

  return (
    <div className="space-y-6">
      {/* ─── Graphique 1 : Délai Moyen par Vol ─── */}
      <div className="theme-card p-5 rounded-lg">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-primary">
            Délai Moyen par Vol : Comparaison par CRNA
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {currentYear} vs {previousYear} : Délai moyen (min/vol) = délai cumulé / nombre de vols.
            Les libellés reprennent les couleurs du graphique d’évolution ci-dessous.
          </p>
        </div>

        <div style={{ width: '100%', height: isMobile ? 310 : 340 }}>
          <ResponsiveContainer>
            {isMobile ? (
              <BarChart
                data={delayChartData}
                layout="vertical"
                barCategoryGap="22%"
                barGap={3}
                margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="var(--text-muted)"
                  domain={[0, delayYMax]}
                  tickFormatter={(v) => `${v.toFixed(1)}`}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={<ColoredCrnaYTick />}
                  interval={0}
                  width={82}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<DelayBarTooltip currentYear={currentYear} />} cursor={{ fill: 'var(--bg-hover)' }} />
                <Legend
                  content={() => (
                    <div className="legend-bar">
                      <span className="legend-chip">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_N }} />
                        Délai moyen {currentYear}
                      </span>
                      <span className="legend-chip">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_N1 }} />
                        Délai moyen {previousYear}
                      </span>
                    </div>
                  )}
                />
                <Bar
                  dataKey={`delayAvg_${currentYear}`}
                  fill={COLOR_N}
                  barSize={12}
                  radius={[0, 4, 4, 0]}
                />
                <Bar
                  dataKey={`delayAvg_${previousYear}`}
                  fill={COLOR_N1}
                  barSize={12}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            ) : (
              <BarChart
                data={delayChartData}
                barCategoryGap="25%"
                barGap={4}
                margin={{ top: 20, right: 20, left: 20, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={<ColoredCrnaTick />}
                  interval={0}
                  height={50}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)' }}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  domain={[0, delayYMax]}
                  tickFormatter={(v) => `${v.toFixed(1)}`}
                  width={56}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  label={{
                    value: 'min / vol',
                    angle: -90,
                    position: 'insideLeft',
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    style: { textAnchor: 'middle' },
                  }}
                />
                <Tooltip content={<DelayBarTooltip currentYear={currentYear} />} cursor={{ fill: 'var(--bg-hover)' }} />
                <Legend
                  content={() => (
                    <div className="legend-bar">
                      <span className="legend-chip">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_N }} />
                        Délai moyen {currentYear}
                      </span>
                      <span className="legend-chip">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLOR_N1 }} />
                        Délai moyen {previousYear}
                      </span>
                    </div>
                  )}
                />
                <Bar
                  dataKey={`delayAvg_${currentYear}`}
                  fill={COLOR_N}
                  barSize={40}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey={`delayAvg_${previousYear}`}
                  fill={COLOR_N1}
                  barSize={40}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* ─── Graphique 2 : Évolution des vols ─── */}
      <div className="theme-card p-5 rounded-lg">
        <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
          <div>
            <h3 className="text-base font-semibold text-primary">
              Évolution Hebdomadaire des Vols par CRNA
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Cliquez sur une ligne de la légende pour isoler un centre
            </p>
          </div>
          {highlightedAcc && (
            <button
              onClick={() => setHighlightedAcc(null)}
              className="control-surface text-xs font-medium px-3 py-1.5 inline-flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
              Réinitialiser
            </button>
          )}
        </div>
        <div style={{ width: '100%', height: isMobile ? 300 : 400 }}>
          <ResponsiveContainer>
            <ComposedChart data={flightsChartData}>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="week" stroke="var(--text-muted)" type="category"
                domain={[1, lastWeekWithData]}
                ticks={Array.from({ length: lastWeekWithData }, (_, i) => i + 1)}
                interval={Math.max(0, Math.floor(lastWeekWithData / 15) - 1)}
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--border-color)' }}
              />
              <YAxis
                stroke="var(--text-muted)"
                domain={[yMin, yMax]}
                ticks={yTicks}
                tickFormatter={formatCompact}
                width={isMobile ? 42 : 56}
                tick={{ fontSize: 11 }}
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
                    strokeWidth={isHighlighted ? 3.5 : 2}
                    opacity={isDimmed ? 0.15 : 1}
                    strokeOpacity={isDimmed ? 0.15 : 1}
                  />
                );
              })}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ─── Tableau récapitulatif ─── */}
      <div className="theme-card p-5 rounded-lg">
        <div className="flex justify-between items-baseline mb-4 flex-wrap gap-2">
          <h3 className="text-base font-semibold text-primary">
            Classement des CRNA par Délai Moyen
          </h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Cumul jusqu’à la semaine {lastWeekWithData}, classement par délai moyen {currentYear}
          </span>
        </div>

        {/* Mobile (< 768px) : 5 cartes compactes sans scroll horizontal */}
        <div className="space-y-3 md:hidden">
          {rankedKPIs.map((stat) => {
            const isDelayBetter = stat.gapDelayAvgPct <= 0;
            const isVolsBetter = stat.evolVolsPct >= 0;
            const delayColor = isDelayBetter ? 'var(--status-positive)' : 'var(--status-negative)';
            const delayBg = isDelayBetter ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
            const volsColor = isVolsBetter ? 'var(--status-positive)' : 'var(--status-negative)';
            const volsBg = isVolsBetter ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
            const isFirst = stat.rank === 1;

            return (
              <div
                key={stat.acc}
                className="rounded-lg p-3 border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: isFirst ? 'var(--status-positive-bg-soft)' : 'var(--bg-card-alt)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold tabular-nums shrink-0"
                      style={{
                        backgroundColor: isFirst ? 'var(--status-positive-bg-strong)' : 'var(--bg-card)',
                        color: isFirst ? 'var(--status-positive)' : 'var(--text-secondary)',
                      }}
                    >
                      {stat.rank}
                    </span>
                    <span className="font-semibold text-sm truncate" style={{ color: stat.color }}>
                      {stat.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-sm font-bold text-primary">
                      {stat.delayAvgN.toFixed(2)}{' '}
                      <span className="text-xs font-normal theme-text-muted">min/vol</span>
                    </span>
                    <span className="status-pill" style={{ color: delayColor, backgroundColor: delayBg }}>
                      {stat.gapDelayAvgPct >= 0 ? '+' : ''}{stat.gapDelayAvgPct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between gap-2 mt-2 pt-2 border-t text-xs tabular-nums"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span className="theme-text-muted">
                    {previousYear} : {stat.delayAvgN1.toFixed(2)} min/vol
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="theme-text-secondary">
                      {formatNumber(stat.cumulVolsN)} vols
                    </span>
                    <span className="status-pill" style={{ color: volsColor, backgroundColor: volsBg }}>
                      {stat.evolVolsPct >= 0 ? '+' : ''}{stat.evolVolsPct.toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tablette & Desktop (>= 768px) : tableau complet */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card-alt)' }}>
                <th className="text-left py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)', width: 44 }}>#</th>
                <th className="text-left py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>CRNA</th>
                <th className="text-right py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>Délai moyen {currentYear}</th>
                <th className="text-right py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>Délai moyen {previousYear}</th>
                <th className="text-right py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>Écart</th>
                <th className="text-right py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>Vols cumulés</th>
                <th className="text-right py-2.5 px-3 font-medium text-xs"
                  style={{ color: 'var(--text-muted)' }}>Évolution vols</th>
              </tr>
            </thead>
            <tbody>
              {rankedKPIs.map((stat) => {
                const isDelayBetter = stat.gapDelayAvgPct <= 0;
                const isVolsBetter = stat.evolVolsPct >= 0;
                const delayColor = isDelayBetter ? 'var(--status-positive)' : 'var(--status-negative)';
                const delayBg = isDelayBetter ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
                const volsColor = isVolsBetter ? 'var(--status-positive)' : 'var(--status-negative)';
                const volsBg = isVolsBetter ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
                const isFirst = stat.rank === 1;

                return (
                  <tr key={stat.acc}
                    className="table-row-hover"
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      backgroundColor: isFirst ? 'var(--status-positive-bg-soft)' : 'transparent',
                    }}>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: isFirst ? 'var(--status-positive-bg-strong)' : 'var(--bg-card-alt)',
                          color: isFirst ? 'var(--status-positive)' : 'var(--text-secondary)',
                        }}>
                        {stat.rank}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold" style={{ color: stat.color }}>
                      {stat.name}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-primary">
                      {stat.delayAvgN.toFixed(2)} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>min/vol</span>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {stat.delayAvgN1.toFixed(2)} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>min/vol</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="status-pill" style={{ color: delayColor, backgroundColor: delayBg }}>
                        {stat.gapDelayAvgPct >= 0 ? '+' : ''}{stat.gapDelayAvgPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-primary">
                      {formatNumber(stat.cumulVolsN)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="status-pill" style={{ color: volsColor, backgroundColor: volsBg }}>
                        {stat.evolVolsPct >= 0 ? '+' : ''}{stat.evolVolsPct.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default View5;