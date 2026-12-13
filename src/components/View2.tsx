import { useEffect, useState, useMemo } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { getAnnualSeries, getLastCompleteWeek, getDataIsoYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';
import { TrafficAndDelayLegend } from './ChartLegends';
import PeriodToggle, { type PeriodOption } from './PeriodToggle';
import { useIsMobile } from '../hooks/useIsMobile';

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

interface CustomChartTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  currentYear: number;
}

const CustomChartTooltip = ({ active, payload, label, currentYear }: CustomChartTooltipProps) => {
  if (!active || !payload || !payload.length) return null;

  const previousYear = currentYear - 1;

  const valueMap: Record<string, number> = {};
  payload.forEach(entry => { valueMap[entry.dataKey] = entry.value; });

  const delayN = valueMap[`Délai ${currentYear}`] ?? 0;
  const delayN1 = valueMap[`Délai ${previousYear}`] ?? 0;
  const volN = valueMap[`Vols ${currentYear}`] ?? 0;
  const volN1 = valueMap[`Vols ${previousYear}`] ?? 0;

  return (
    <div className="tooltip">
      <div className="grid-3-auto tooltip-title">
        <span>Semaine {label}</span>
        <span className="text-right" style={{ color: CAUSE_COLORS.capacity }}>{currentYear}</span>
        <span className="text-right" style={{ color: CAUSE_COLORS_PREV.capacity }}>{previousYear}</span>
      </div>
      <div className="grid-3-auto-compact">
        <span>Délai (min)</span>
        <span className="text-right tabular-nums">{formatNumber(delayN)}</span>
        <span className="text-right tabular-nums" style={{ opacity: 0.7 }}>{formatNumber(delayN1)}</span>
        <span>Vols</span>
        <span className="text-right tabular-nums">{formatNumber(volN)}</span>
        <span className="text-right tabular-nums" style={{ opacity: 0.7 }}>{formatNumber(volN1)}</span>
      </div>
    </div>
  );
};

interface View2Props {
  data: AccData;
  isActive?: boolean;
}

const View2 = ({ data, isActive }: View2Props) => {
  const currentYear = getDataIsoYear(data);
  const previousYear = currentYear - 1;

  const { weeks, flights, flightsPrev, totalDelays, totalDelaysPrev } = getAnnualSeries(data);
  const lastWeekWithData = getLastCompleteWeek(data);

  const [period, setPeriod] = useState<PeriodOption>('12w');
  const isMobile = useIsMobile();
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());
  const toggleSeries = (key: string) => {
    setHiddenSeries(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
      return () => clearTimeout(timer);
    }
  }, [isActive, period]);

  // Calcul de la plage de semaines selon la période sélectionnée
  const { startWeek, endWeek, periodLabel } = useMemo(() => {
    if (period === '4w') {
      return {
        startWeek: Math.max(1, lastWeekWithData - 3),
        endWeek: lastWeekWithData,
        periodLabel: '4 dernières semaines',
      };
    }
    if (period === '12w') {
      return {
        startWeek: Math.max(1, lastWeekWithData - 11),
        endWeek: lastWeekWithData,
        periodLabel: '12 dernières semaines',
      };
    }
    return {
      startWeek: 1,
      endWeek: lastWeekWithData,
      periodLabel: 'année complète',
    };
  }, [period, lastWeekWithData]);

  const chartData = useMemo(() => {
    return weeks
      .map((w, idx) => ({
        week: w,
        [`Délai ${currentYear}`]: Math.round(totalDelays[idx] || 0),
        [`Délai ${previousYear}`]: Math.round(totalDelaysPrev[idx] || 0),
        [`Vols ${currentYear}`]: Math.round(flights[idx] || 0),
        [`Vols ${previousYear}`]: Math.round(flightsPrev[idx] || 0),
      }))
      .filter(d => d.week >= startWeek && d.week <= endWeek);
  }, [weeks, totalDelays, totalDelaysPrev, flights, flightsPrev, startWeek, endWeek, currentYear, previousYear]);

  // ─── Axe GAUCHE (délais, barres) : toujours à 0 ───
  const maxDelay = Math.max(
    1,
    ...totalDelays.slice(startWeek - 1, endWeek),
    ...totalDelaysPrev.slice(startWeek - 1, endWeek)
  );
  const yLeftMax = Math.ceil(maxDelay / 500) * 500 || 500;
  const yLeftTicks = Array.from({ length: yLeftMax / 500 + 1 }, (_, i) => i * 500);

  // ─── Axe DROIT (vols, lignes) : auto-scale ───
  const { yRightMin, yRightMax, yRightTicks } = useMemo(() => {
    const flightsN = flights.slice(startWeek - 1, endWeek).filter(v => v > 0);
    const flightsN1 = flightsPrev.slice(startWeek - 1, endWeek).filter(v => v > 0);
    const allVals = [...flightsN, ...flightsN1];

    if (allVals.length === 0) {
      return { yRightMin: 0, yRightMax: 1000, yRightTicks: [0, 500, 1000] };
    }

    const min = Math.min(...allVals);
    const max = Math.max(...allVals);

    // Padding de 10% en dessous du minimum, 5% au-dessus du maximum
    const paddingBottom = Math.max(100, min * 0.10);
    const paddingTop = Math.max(100, max * 0.05);

    const rawMin = Math.max(0, min - paddingBottom);
    const rawMax = max + paddingTop;

    // Arrondi à la centaine
    const yMin = Math.floor(rawMin / 100) * 100;
    const yMax = Math.ceil(rawMax / 100) * 100;

    // Génération des ticks avec un pas adapté
    const range = yMax - yMin;
    let step = 100;
    if (range > 2000) step = 500;
    if (range > 5000) step = 1000;
    if (range > 10000) step = 2000;

    const ticks = [];
    for (let v = yMin; v <= yMax; v += step) ticks.push(v);
    if (ticks[ticks.length - 1] < yMax) ticks.push(yMax);

    return { yRightMin: yMin, yRightMax: yMax, yRightTicks: ticks };
  }, [flights, flightsPrev, startWeek, endWeek]);

  const tickInterval = chartData.length <= 14 ? 0 : Math.floor(chartData.length / 12);

  return (
    <div className="theme-card p-5 rounded-lg">
      <div className="flex justify-between items-start mb-4 flex-wrap gap-3">
        <div>
          <h3 className="text-base font-semibold text-primary">
            Trafic et Délai : {currentYear} vs {previousYear}
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {periodLabel}, échelle des vols auto-adaptée
          </p>
        </div>
        <PeriodToggle value={period} onChange={setPeriod} />
      </div>
      <div style={{ width: '100%', height: isMobile ? 300 : 420 }}>
        <ResponsiveContainer>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
            <XAxis
              dataKey="week"
              stroke="var(--text-muted)"
              type="category"
              interval={isMobile ? Math.max(tickInterval, Math.floor(chartData.length / 6)) : tickInterval}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--border-color)' }}
            />
            <YAxis
              yAxisId="left"
              stroke="var(--text-muted)"
              domain={[0, yLeftMax]}
              ticks={yLeftTicks}
              tickFormatter={formatCompact}
              width={isMobile ? 42 : 56}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="var(--text-muted)"
              domain={[yRightMin, yRightMax]}
              ticks={yRightTicks}
              tickFormatter={formatCompact}
              width={isMobile ? 42 : 56}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomChartTooltip currentYear={currentYear} />} cursor={{ fill: 'var(--bg-hover)' }} />
            <Legend
              content={
                <TrafficAndDelayLegend
                  currentYear={currentYear}
                  previousYear={previousYear}
                  hiddenKeys={hiddenSeries}
                  onToggle={toggleSeries}
                />
              }
            />

            <Bar yAxisId="left" dataKey={`Délai ${currentYear}`} hide={hiddenSeries.has(`Délai ${currentYear}`)} fill={CAUSE_COLORS.capacity} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar yAxisId="left" dataKey={`Délai ${previousYear}`} hide={hiddenSeries.has(`Délai ${previousYear}`)} fill={CAUSE_COLORS_PREV.capacity} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Line yAxisId="right" type="monotone" dataKey={`Vols ${currentYear}`} hide={hiddenSeries.has(`Vols ${currentYear}`)}
              stroke="var(--line-current)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }} strokeWidth={2.5} />
            <Line yAxisId="right" type="monotone" dataKey={`Vols ${previousYear}`} hide={hiddenSeries.has(`Vols ${previousYear}`)}
              stroke="var(--line-previous)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }} strokeWidth={2} strokeDasharray="5 5" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default View2;