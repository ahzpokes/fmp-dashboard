import React, { useEffect, useState, useMemo } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { getAnnualSeries, getLastCompleteWeek, getDataIsoYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS } from '../utils/theme';
import { CausesOnlyLegend } from './ChartLegends';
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

  const valueMap: Record<string, number> = {};
  payload.forEach(entry => { valueMap[entry.dataKey] = entry.value; });

  const rows = [
    { key: 'Capacity/Staffing', label: 'Capacity/Staffing', color: CAUSE_COLORS.capacity },
    { key: 'Weather', label: 'Weather', color: CAUSE_COLORS.weather },
    { key: 'Other', label: 'Other', color: CAUSE_COLORS.other },
    { key: 'Disruption', label: 'Disruption', color: CAUSE_COLORS.disruption },
  ];

  const total = rows.reduce((sum, r) => sum + (valueMap[r.key] ?? 0), 0);

  return (
    <div className="tooltip">
      <div className="grid-2-auto tooltip-title">
        <span>Semaine {label}</span>
        <span className="text-accent-amber text-right">
          {currentYear}
        </span>
      </div>
      <div className="grid-2-auto" style={{ gap: '4px 12px' }}>
        {rows.map((row, i) => (
          <React.Fragment key={i}>
            <span className="flex items-center gap-1.5 font-medium" style={{ color: row.color }}>
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
              {row.label}
            </span>
            <span className="text-right tabular-nums">
              {formatNumber(valueMap[row.key] ?? 0)}
            </span>
          </React.Fragment>
        ))}
        <div className="divider-y" style={{ gridColumn: 'span 2' }} />
        <span className="font-semibold">Total délai</span>
        <span className="text-accent-amber text-right font-bold tabular-nums">
          {formatNumber(total)}
        </span>
        <span className="theme-text-secondary">Vols</span>
        <span className="text-right tabular-nums">
          {formatNumber(valueMap['Vols'] ?? 0)}
        </span>
      </div>
    </div>
  );
};

interface View3Props {
  data: AccData;
  isActive?: boolean;
}

const View3 = ({ data, isActive }: View3Props) => {
  const currentYear = getDataIsoYear(data);
  const {
    weeks,
    flights,
    delaysByCause: { capacityStaffing, weather, other, disruption }
  } = getAnnualSeries(data);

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
        'Capacity/Staffing': capacityStaffing[idx] || 0,
        'Weather': weather[idx] || 0,
        'Other': other[idx] || 0,
        'Disruption': disruption[idx] || 0,
        'Vols': flights[idx] || 0,
      }))
      .filter(d => d.week >= startWeek && d.week <= endWeek);
  }, [weeks, capacityStaffing, weather, other, disruption, flights, startWeek, endWeek]);

  const periodSummary = useMemo(() => {
    const sums = {
      capacity: chartData.reduce((acc, d) => acc + d['Capacity/Staffing'], 0),
      weather: chartData.reduce((acc, d) => acc + d['Weather'], 0),
      other: chartData.reduce((acc, d) => acc + d['Other'], 0),
      disruption: chartData.reduce((acc, d) => acc + d['Disruption'], 0),
    };
    const total = sums.capacity + sums.weather + sums.other + sums.disruption;
    const denom = total || 1;
    return {
      total,
      causes: [
        { label: 'Capacity / Staffing', value: sums.capacity, pct: (sums.capacity / denom) * 100, color: CAUSE_COLORS.capacity },
        { label: 'Weather', value: sums.weather, pct: (sums.weather / denom) * 100, color: CAUSE_COLORS.weather },
        { label: 'Other', value: sums.other, pct: (sums.other / denom) * 100, color: CAUSE_COLORS.other },
        { label: 'Disruption', value: sums.disruption, pct: (sums.disruption / denom) * 100, color: CAUSE_COLORS.disruption },
      ],
    };
  }, [chartData]);

  // ─── Axe GAUCHE (délais, barres) : toujours à 0 ───
  const maxDelay = Math.max(
    1,
    ...capacityStaffing.slice(startWeek - 1, endWeek).map((v, i) => {
      const idx = startWeek - 1 + i;
      return v + (weather[idx] || 0) + (other[idx] || 0) + (disruption[idx] || 0);
    })
  );
  const yLeftMax = Math.ceil(maxDelay / 500) * 500 || 500;
  const yLeftTicks = Array.from({ length: yLeftMax / 500 + 1 }, (_, i) => i * 500);

  // ─── Axe DROIT (vols, ligne) : auto-scale ───
  const { yRightMin, yRightMax, yRightTicks } = useMemo(() => {
    const flightsPeriod = flights.slice(startWeek - 1, endWeek).filter(v => v > 0);

    if (flightsPeriod.length === 0) {
      return { yRightMin: 0, yRightMax: 1000, yRightTicks: [0, 500, 1000] };
    }

    const min = Math.min(...flightsPeriod);
    const max = Math.max(...flightsPeriod);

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
  }, [flights, startWeek, endWeek]);

  const tickInterval = chartData.length <= 14 ? 0 : Math.floor(chartData.length / 12);

  return (
    <div className="theme-card p-5 rounded-lg">
      <div className="flex justify-between items-start mb-4 flex-wrap gap-3">
        <div>
          <h3 className="text-base font-semibold text-primary">
            Analyse des Causes de Retard {currentYear}
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {periodLabel}, échelle des vols auto-adaptée
          </p>
        </div>
        <PeriodToggle value={period} onChange={setPeriod} />
      </div>

      {/* ─── Résumé de la période sélectionnée ─── */}
      <div className="mb-4">
        <div className="h-2 rounded-full overflow-hidden flex gap-px mb-3" style={{ backgroundColor: 'var(--bg-card-alt)' }}>
          {periodSummary.causes.map(c => (
            <div
              key={c.label}
              style={{ width: `${c.pct}%`, backgroundColor: c.color }}
              title={`${c.label} : ${c.pct.toFixed(1)}%`}
            />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {periodSummary.causes.map(c => (
            <div key={c.label} className="theme-card-alt px-3 py-2 rounded-lg">
              <div className="flex items-center gap-1.5 text-xs theme-text-secondary">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                <span className="truncate">{c.label}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-base font-bold text-primary">{c.pct.toFixed(1)}%</span>
                <span className="text-xs theme-text-muted">{formatNumber(c.value)} min</span>
              </div>
            </div>
          ))}
        </div>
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
            <Legend content={<CausesOnlyLegend currentYear={currentYear} hiddenKeys={hiddenSeries} onToggle={toggleSeries} />} />
            <Bar yAxisId="left" dataKey="Capacity/Staffing" stackId="a" hide={hiddenSeries.has('Capacity/Staffing')} fill={CAUSE_COLORS.capacity} maxBarSize={28} />
            <Bar yAxisId="left" dataKey="Weather" stackId="a" hide={hiddenSeries.has('Weather')} fill={CAUSE_COLORS.weather} maxBarSize={28} />
            <Bar yAxisId="left" dataKey="Other" stackId="a" hide={hiddenSeries.has('Other')} fill={CAUSE_COLORS.other} maxBarSize={28} />
            <Bar yAxisId="left" dataKey="Disruption" stackId="a" hide={hiddenSeries.has('Disruption')} fill={CAUSE_COLORS.disruption} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Line yAxisId="right" type="monotone" dataKey="Vols" hide={hiddenSeries.has('Vols')}
              stroke="var(--line-current)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }} strokeWidth={2.5} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default View3;