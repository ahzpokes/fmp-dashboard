import React, { useState, useMemo, useEffect } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, PieChart, Pie, Cell, ReferenceLine
} from 'recharts';
import { getWeekData, getLastWeekWithData, computeWeekKPIs, getIsoYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';
import { WeeklyLegend } from './ChartLegends';
import { useIsMobile } from '../hooks/useIsMobile';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

// Couleurs N / N-1 alignées sur la Vue 2
const N_COLOR = '#3b82f6';
const N1_COLOR = '#93c5fd';

const formatDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
};

type ComparisonMode = 'S-1' | 'N-1';

/* ───────────────────────── Tooltip (mode S-1) ───────────────────────── */

interface TooltipS1Props {
  active?: boolean;
  payload?: any[];
  label?: string;
  prevLabel?: string;
}

const TooltipS1 = ({ active, payload, label, prevLabel = 'S-1' }: TooltipS1Props) => {
  if (!active || !payload || !payload.length) return null;

  const dayIndex = DAYS.indexOf(label ?? '');
  if (dayIndex === -1) return null;

  const firstPayload = payload[0];
  const datesS = firstPayload.payload?.datesS;
  const datesS1 = firstPayload.payload?.datesS1;
  const dateS = datesS && datesS[dayIndex] ? formatDate(datesS[dayIndex]) : '';
  const dateS1 = datesS1 && datesS1[dayIndex] ? formatDate(datesS1[dayIndex]) : '';

  const valueMap: Record<string, number | null> = {};
  payload.forEach(entry => { valueMap[entry.dataKey] = entry.value; });

  const causeKeys = ['Capacity', 'Weather', 'Other', 'Disruption'];
  const totalS = causeKeys.reduce((sum, k) => sum + (valueMap[`${k} S`] ?? 0), 0);
  const totalS1 = causeKeys.reduce((sum, k) => sum + (valueMap[`${k} S-1`] ?? 0), 0);

  const rows = [
    { key: 'Capacity', label: 'Capacity', color: CAUSE_COLORS.capacity },
    { key: 'Weather', label: 'Weather', color: CAUSE_COLORS.weather },
    { key: 'Other', label: 'Other', color: CAUSE_COLORS.other },
    { key: 'Disruption', label: 'Disruption', color: CAUSE_COLORS.disruption },
  ];

  const numStyle: React.CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' };

  return (
    <div style={{
      backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 6, padding: '10px 14px', fontSize: 12,
      color: 'var(--text-primary)', minWidth: 260,
    }}>
      <div style={{
        display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 12,
        fontWeight: 'bold', marginBottom: 6,
        borderBottom: '1px solid var(--border-color)', paddingBottom: 6,
      }}>
        <span>{label}</span>
        <span style={{ color: N_COLOR, textAlign: 'right' }}>S ({dateS})</span>
        <span style={{ color: N1_COLOR, textAlign: 'right' }}>{prevLabel} ({dateS1})</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: '4px 12px' }}>
        {rows.map((row, i) => (
          <React.Fragment key={i}>
            <span style={{ color: row.color, fontWeight: 500 }}>{row.label}</span>
            <span style={numStyle}>{valueMap[`${row.key} S`] ?? 0}</span>
            <span style={{ ...numStyle, opacity: 0.7 }}>{valueMap[`${row.key} S-1`] ?? 0}</span>
          </React.Fragment>
        ))}
        <div style={{ gridColumn: 'span 3', borderTop: '1px solid var(--border-color)', margin: '6px 0' }} />
        <span style={{ fontWeight: 'bold' }}>TOTAL DÉLAI</span>
        <span style={{ ...numStyle, color: N_COLOR, fontWeight: 'bold' }}>{totalS}</span>
        <span style={{ ...numStyle, color: N1_COLOR, fontWeight: 'bold', opacity: 0.85 }}>{totalS1}</span>
        <div style={{ gridColumn: 'span 3', borderTop: '1px solid var(--border-color)', margin: '6px 0' }} />
        <span>Vols</span>
        <span style={numStyle}>{valueMap['Vols S'] ?? 0}</span>
        <span style={{ ...numStyle, opacity: 0.7 }}>{valueMap['Vols S-1'] ?? 0}</span>
      </div>
    </div>
  );
};

/* ───────────────────────── Tooltip (mode N-1) ───────────────────────── */

interface TooltipN1Props {
  active?: boolean;
  payload?: any[];
  label?: string;
  currentYear: number;
  previousYear: number;
}

const TooltipN1 = ({ active, payload, label, currentYear, previousYear }: TooltipN1Props) => {
  if (!active || !payload || !payload.length) return null;

  const dayIndex = DAYS.indexOf(label ?? '');
  if (dayIndex === -1) return null;

  const firstPayload = payload[0];
  const datesS = firstPayload.payload?.datesS;
  const datesS1 = firstPayload.payload?.datesS1;
  const dateS = datesS && datesS[dayIndex] ? formatDate(datesS[dayIndex]) : '';
  const dateS1 = datesS1 && datesS1[dayIndex] ? formatDate(datesS1[dayIndex]) : '';

  const valueMap: Record<string, number | null> = {};
  payload.forEach(entry => { valueMap[entry.dataKey] = entry.value; });

  const numStyle: React.CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' };

  return (
    <div style={{
      backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 6, padding: '10px 14px', fontSize: 12,
      color: 'var(--text-primary)', minWidth: 240,
    }}>
      <div style={{
        display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 12,
        fontWeight: 'bold', marginBottom: 6,
        borderBottom: '1px solid var(--border-color)', paddingBottom: 6,
      }}>
        <span>{label}</span>
        <span style={{ color: N_COLOR, textAlign: 'right' }}>{currentYear} ({dateS})</span>
        <span style={{ color: N1_COLOR, textAlign: 'right' }}>{previousYear} ({dateS1})</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: '4px 12px' }}>
        <span style={{ fontWeight: 'bold' }}>Délai total</span>
        <span style={{ ...numStyle, color: N_COLOR, fontWeight: 'bold' }}>
          {valueMap['Total S'] ?? 0}
        </span>
        <span style={{ ...numStyle, color: N1_COLOR, fontWeight: 'bold' }}>
          {valueMap['Total S-1'] ?? 0}
        </span>
        <span>Vols</span>
        <span style={numStyle}>{valueMap['Vols S'] ?? 0}</span>
        <span style={{ ...numStyle, opacity: 0.7 }}>{valueMap['Vols S-1'] ?? 0}</span>
      </div>
    </div>
  );
};

/* ───────────────────────── View4 ───────────────────────── */

interface View4Props {
  data: AccData;
  isActive?: boolean;
}

const View4 = ({ data, isActive }: View4Props) => {
  const initialWeek = useMemo(() => getLastWeekWithData(data), [data]);
  const [selectedWeek, setSelectedWeek] = useState(initialWeek);
  const [display, setDisplay] = useState('combined');
  const isMobile = useIsMobile();
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('S-1');

  const prevLabel = comparisonMode === 'N-1' ? 'N-1' : 'S-1';
  const prevIsN1 = comparisonMode === 'N-1';

  useEffect(() => { setSelectedWeek(initialWeek); }, [initialWeek]);

  const weekData = useMemo(() => getWeekData(data, selectedWeek), [data, selectedWeek]);

  // S-1 : semaine précédente (dans l'année N)
  // N-1 : même semaine ISO, année précédente
  const weekPrevData = useMemo(() => {
    if (comparisonMode === 'S-1') return getWeekData(data, selectedWeek - 1);
    return getWeekData(data, selectedWeek, 'previous');
  }, [data, selectedWeek, comparisonMode]);

  // ── Année de la semaine sélectionnée (règle ISO 8601 : année du jeudi) ──
  // Évite les bugs aux changements d'année : S1 qui démarre en décembre N-1,
  // S52/S53 qui débordent sur janvier N+1.
  const currentYear = useMemo(() => {
    const dates = weekData?.dates || [];
    const thursday = dates[3];
    if (thursday) return getIsoYear(thursday);
    const firstValid = dates.find(Boolean);
    if (firstValid) return getIsoYear(firstValid);
    return getIsoYear();
  }, [weekData]);

  const previousYear = currentYear - 1;

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
      return () => clearTimeout(timer);
    }
  }, [isActive, selectedWeek, display, comparisonMode]);

  if (!weekData) {
    return <div className="text-center py-10 theme-text-muted">Aucune donnée pour la semaine {selectedWeek}</div>;
  }

  const datesS = weekData.dates || [];
  const hasRealPrevCauses = !prevIsN1 || weekData.delaysPreviousYear?.isEstimated === false;
  const useTotalOnlyPrev = prevIsN1 && !hasRealPrevCauses;

  // Dates de la semaine N-1 : on décale les dates de S d'un an en arrière.
  // Approximation : les dates civiles de la "même semaine" N-1 ne
  // correspondent pas toujours exactement (calendrier ISO).
  const datesS1 = comparisonMode === 'N-1'
    ? datesS.map(d => {
        if (!d) return '';
        const dt = new Date(d);
        dt.setFullYear(dt.getFullYear() - 1);
        return dt.toISOString().slice(0, 10);
      })
    : (weekPrevData?.dates || []);

  const dailyChartData = DAYS.map((day, idx) => {
    const hasData = idx <= weekData.lastDayWithData;

    const totalSDay = hasData
      ? (weekData.delays.capacityStaffing?.[idx] || 0)
        + (weekData.delays.weather?.[idx] || 0)
        + (weekData.delays.other?.[idx] || 0)
        + (weekData.delays.disruption?.[idx] || 0)
      : null;

    const base = {
      day,
      'Vols S': hasData ? (weekData.flights?.[idx] || 0) : null,
      'Vols S-1': weekPrevData?.flights?.[idx] ?? null,
      datesS, datesS1,
    };

    if (useTotalOnlyPrev) {
      return {
        ...base,
        'Total S': totalSDay,
        'Total S-1': weekPrevData?.delays.total?.[idx] ?? null,
      };
    }

    return {
      ...base,
      'Capacity S': hasData ? (weekData.delays.capacityStaffing?.[idx] || 0) : null,
      'Weather S': hasData ? (weekData.delays.weather?.[idx] || 0) : null,
      'Other S': hasData ? (weekData.delays.other?.[idx] || 0) : null,
      'Disruption S': hasData ? (weekData.delays.disruption?.[idx] || 0) : null,
      'Capacity S-1': weekPrevData?.delays.capacityStaffing?.[idx] ?? null,
      'Weather S-1': weekPrevData?.delays.weather?.[idx] ?? null,
      'Other S-1': weekPrevData?.delays.other?.[idx] ?? null,
      'Disruption S-1': weekPrevData?.delays.disruption?.[idx] ?? null,
    };
  });

  const validData = dailyChartData.filter(d => d['Vols S'] !== null);

  const maxDelay = Math.max(
    1,
    ...validData.map(d => {
      if (useTotalOnlyPrev) return Math.max((d as any)['Total S'] || 0, (d as any)['Total S-1'] || 0);
      return Math.max(
        ((d as any)['Capacity S'] || 0) + ((d as any)['Weather S'] || 0) + ((d as any)['Other S'] || 0) + ((d as any)['Disruption S'] || 0),
        ((d as any)['Capacity S-1'] || 0) + ((d as any)['Weather S-1'] || 0) + ((d as any)['Other S-1'] || 0) + ((d as any)['Disruption S-1'] || 0)
      );
    })
  );

  const maxFlights = Math.max(
    1,
    ...validData.map(d => d['Vols S'] || 0),
    ...(weekPrevData ? validData.map(d => d['Vols S-1'] || 0) : [0])
  );

  const minFlights = Math.min(
    ...validData.map(d => d['Vols S'] || Infinity),
    ...(weekPrevData ? validData.map(d => d['Vols S-1'] || Infinity) : [Infinity])
  );

  const padding = Math.max(200, minFlights * 0.05);
  const rawMin = Math.max(0, minFlights - padding);
  const yRightMin = Math.floor(rawMin / 100) * 100;
  const yRightMax = Math.ceil(maxFlights / 100) * 100;

  const range = yRightMax - yRightMin;
  let step = 100;
  if (range > 2000) step = 500;
  if (range > 5000) step = 1000;
  if (range > 10000) step = 2000;

  const yRightTicks: number[] = [];
  for (let v = yRightMin; v <= yRightMax; v += step) yRightTicks.push(v);
  if (yRightTicks[yRightTicks.length - 1] < yRightMax) yRightTicks.push(yRightMax);

  const yLeftMax = Math.ceil(maxDelay / 500) * 500 || 500;
  const yLeftTicks = Array.from({ length: yLeftMax / 500 + 1 }, (_, i) => i * 500);

  const totalsS = {
    capacity: weekData.delays.capacityStaffing?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    weather: weekData.delays.weather?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    other: weekData.delays.other?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    disruption: weekData.delays.disruption?.reduce((a: number, b) => a + (b || 0), 0) || 0,
  };

  const totalsS1 = weekPrevData ? {
    capacity: weekPrevData.delays.capacityStaffing?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    weather: weekPrevData.delays.weather?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    other: weekPrevData.delays.other?.reduce((a: number, b) => a + (b || 0), 0) || 0,
    disruption: weekPrevData.delays.disruption?.reduce((a: number, b) => a + (b || 0), 0) || 0,
  } : { capacity: 0, weather: 0, other: 0, disruption: 0 };

  const grandTotalS = Object.values(totalsS).reduce((a, b) => a + b, 0) || 1;
  const grandTotalS1 = Object.values(totalsS1).reduce((a, b) => a + b, 0) || 1;

  // Chart "Répartition des Causes (%)" (S-1 ou N-1 si causes réelles disponibles)
  const causesChartData = [
    {
      name: prevIsN1 ? `${previousYear}` : `S${selectedWeek - 1}`,
      Capacity: Math.round((totalsS1.capacity / grandTotalS1) * 100),
      Weather: Math.round((totalsS1.weather / grandTotalS1) * 100),
      Other: Math.round((totalsS1.other / grandTotalS1) * 100),
      Disruption: Math.round((totalsS1.disruption / grandTotalS1) * 100),
    },
    {
      name: prevIsN1 ? `${currentYear}` : `S${selectedWeek}`,
      Capacity: Math.round((totalsS.capacity / grandTotalS) * 100),
      Weather: Math.round((totalsS.weather / grandTotalS) * 100),
      Other: Math.round((totalsS.other / grandTotalS) * 100),
      Disruption: Math.round((totalsS.disruption / grandTotalS) * 100),
    },
  ];

  // Pie data (mode N-1 uniquement) : composition des causes de S
  const pieData = [
    { name: 'Capacity/Staffing', value: Math.round(totalsS.capacity), color: CAUSE_COLORS.capacity },
    { name: 'Weather',           value: Math.round(totalsS.weather),  color: CAUSE_COLORS.weather },
    { name: 'Other',             value: Math.round(totalsS.other),    color: CAUSE_COLORS.other },
    { name: 'Disruption',        value: Math.round(totalsS.disruption), color: CAUSE_COLORS.disruption },
  ].filter(d => d.value > 0);

  const pieTotal = pieData.reduce((a, b) => a + b.value, 0);

  const maxDays = weekData.lastDayWithData + 1;
  const kpis = computeWeekKPIs(weekData, weekPrevData, maxDays);

  const availableWeeks = Object.keys(data.weekly || {}).map(Number).sort((a, b) => b - a);
  const lastDayName = weekData.lastDayWithData >= 0 ? DAYS[weekData.lastDayWithData] : 'Aucun';

  const showBars = display === 'combined' || display === 'delays';
  const showLines = display === 'combined' || display === 'traffic';

  const KpiBadge = ({ pct, invertColors }: { pct: number; invertColors: boolean }) => {
    const isPositive = invertColors ? pct < 0 : pct >= 0;
    const color = isPositive ? 'var(--status-positive)' : 'var(--status-negative)';
    const bg = isPositive ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
    const arrow = pct >= 0 ? 'M5 10l7-7m0 0l7 7m-7-7v18' : 'M19 14l-7 7m0 0l-7-7m7 7V3';
    return (
      <div className="status-pill mt-1.5 w-fit"
        style={{ color, backgroundColor: bg }}>
        <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={arrow} />
        </svg>
        <span>{pct >= 0 ? '+' : ''}{pct.toFixed(2)}%</span>
        <span className="hidden md:inline theme-text-muted font-normal ml-0.5">vs {prevLabel}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* ─── Barre de contrôle ─── */}
      <div className="theme-card p-4 rounded-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <label className="font-semibold text-sm theme-text-secondary">Semaine à analyser :</label>
            <select
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(Number(e.target.value))}
              className="control-surface font-bold px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 cursor-pointer"
              style={{ color: 'var(--accent-amber)' }}
            >
              {availableWeeks.map(w => (<option key={w} value={w}>Semaine {w}</option>))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <label className="font-semibold text-sm theme-text-secondary">Comparer à :</label>
            <div className="segmented-track text-xs">
              {([
                { id: 'S-1', label: 'S-1 (sem. préc.)' },
                { id: 'N-1', label: 'N-1 (an préc.)' },
              ] as { id: ComparisonMode; label: string }[]).map(opt => {
                const active = comparisonMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setComparisonMode(opt.id)}
                    className={`segmented-btn ${active ? 'segmented-btn-active' : ''}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="text-xs theme-text-secondary">
          Comparaison :{' '}
          {prevIsN1 ? (
            <>
              <span style={{ color: N_COLOR, fontWeight: 'bold' }}>
                S{selectedWeek} ({currentYear})
              </span>
              {' vs '}
              <span style={{ color: N1_COLOR, fontWeight: 'bold' }}>
                {previousYear}
              </span>
            </>
          ) : (
            <>
              <span style={{ color: 'var(--accent-amber)', fontWeight: 'bold' }}>
                S{selectedWeek}
              </span>
              {' vs '}
              <span style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>
                S{selectedWeek - 1}
              </span>
            </>
          )}
          <span className="border-l h-3 mx-2 inline-block align-middle" style={{ borderColor: 'var(--border-color)' }} />
          <span className="theme-text-muted">
            Données jusqu’au <strong style={{ color: 'var(--accent-amber)' }}>{lastDayName}</strong>
          </span>
        </div>
      </div>

      {/* ─── KPI cards ─── */}
      {(() => {
        const weeklyKpis = [
          {
            label: 'Vols sur la Semaine',
            shortLabel: 'Vols',
            value: kpis.flights.toLocaleString('fr-FR'),
            unit: '',
            pct: kpis.flightsPct,
            invertColors: false,
          },
          {
            label: 'Délai Semaine',
            shortLabel: 'Délai (min)',
            value: kpis.totalDelay.toLocaleString('fr-FR'),
            unit: 'min',
            pct: kpis.delayPct,
            invertColors: true,
          },
          {
            label: 'Délai Moyen / Vol',
            shortLabel: 'Moy. / vol',
            value: kpis.avgDelay.toFixed(2),
            unit: 'min',
            pct: kpis.avgDelayPct,
            invertColors: true,
          },
        ];

        return (
          <>
            {/* Mobile (< 768px) : bandeau unifié 3 colonnes sur 1 ligne */}
            <div className="theme-card p-3 rounded-lg grid grid-cols-3 kpi-strip-mobile md:hidden">
              {weeklyKpis.map((item) => (
                <div key={item.label} className="px-2 min-w-0 first:pl-1 last:pr-1">
                  <div className="text-xs font-medium theme-text-muted truncate mb-1">
                    {item.shortLabel}
                  </div>
                  <div className="text-base sm:text-xl font-bold tracking-tight tabular-nums text-primary truncate">
                    {item.value}
                  </div>
                  <KpiBadge pct={item.pct} invertColors={item.invertColors} />
                </div>
              ))}
            </div>

            {/* Tablette & Desktop (>= 768px) : 3 cartes séparées */}
            <div className="hidden md:grid md:grid-cols-3 gap-4">
              {weeklyKpis.map((item) => (
                <div key={item.label} className="theme-card p-5 rounded-lg">
                  <div className="text-xs font-medium theme-text-muted mb-2">{item.label}</div>
                  <div className="text-3xl font-bold tracking-tight tabular-nums text-primary">
                    {item.value}
                    {item.unit && (
                      <span className="text-sm font-normal theme-text-muted ml-1">{item.unit}</span>
                    )}
                  </div>
                  <KpiBadge pct={item.pct} invertColors={item.invertColors} />
                </div>
              ))}
            </div>
          </>
        );
      })()}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* ─── Graphique journalier ─── */}
        <div className="theme-card p-5 rounded-lg xl:col-span-7">
          <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
            <h3 className="text-base font-semibold text-primary">
              Trafic & Délai par Causes - Jours
            </h3>
            <div className="segmented-track text-xs">
              {[
                { id: 'combined', label: 'Combiné' },
                { id: 'delays', label: 'Délais' },
                { id: 'traffic', label: 'Trafic' },
              ].map(opt => {
                const isActiveBtn = display === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setDisplay(opt.id)}
                    className={`segmented-btn ${isActiveBtn ? 'segmented-btn-active' : ''}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ width: '100%', height: isMobile ? 280 : 340 }}>
            <ResponsiveContainer>
              <ComposedChart data={dailyChartData} barCategoryGap="20%" barGap={2}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="day" stroke="var(--text-muted)" tick={{ fontSize: 11 }} tickFormatter={(v) => (isMobile ? String(v).slice(0, 3) : v)} tickLine={false} axisLine={{ stroke: 'var(--border-color)' }} />
                <YAxis yAxisId="left" stroke="var(--text-muted)" domain={[0, yLeftMax]} ticks={yLeftTicks} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={isMobile ? 40 : 48} />
                <YAxis yAxisId="right" orientation="right" stroke="var(--text-muted)" domain={[yRightMin, yRightMax]} ticks={yRightTicks} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={isMobile ? 42 : 52} />
                <Tooltip
                  content={
                    useTotalOnlyPrev
                      ? <TooltipN1 currentYear={currentYear} previousYear={previousYear} />
                      : <TooltipS1 prevLabel={prevIsN1 ? String(previousYear) : prevLabel} />
                  }
                  cursor={{ fill: 'var(--bg-hover)' }}
                />
                <Legend
                  content={
                    <WeeklyLegend
                      selectedWeek={selectedWeek}
                      prevLabel={prevLabel}
                      prevIsN1={prevIsN1}
                      hasRealPrevCauses={hasRealPrevCauses}
                      currentYear={currentYear}
                      previousYear={previousYear}
                    />
                  }
                />

                {showBars && useTotalOnlyPrev && (
                  <>
                    <Bar yAxisId="left" dataKey="Total S" fill={N_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar yAxisId="left" dataKey="Total S-1" fill={N1_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </>
                )}

                {showBars && !useTotalOnlyPrev && (
                  <>
                    <Bar yAxisId="left" dataKey="Capacity S" stackId="S" fill={CAUSE_COLORS.capacity} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Weather S" stackId="S" fill={CAUSE_COLORS.weather} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Other S" stackId="S" fill={CAUSE_COLORS.other} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Disruption S" stackId="S" fill={CAUSE_COLORS.disruption} radius={[4, 4, 0, 0]} maxBarSize={26} />

                    <Bar yAxisId="left" dataKey="Capacity S-1" stackId="S1" fill={CAUSE_COLORS_PREV.capacity} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Weather S-1" stackId="S1" fill={CAUSE_COLORS_PREV.weather} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Other S-1" stackId="S1" fill={CAUSE_COLORS_PREV.other} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Disruption S-1" stackId="S1" fill={CAUSE_COLORS_PREV.disruption} radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </>
                )}

                {showLines && (
                  <>
                    <Line yAxisId="right" type="monotone" dataKey="Vols S"
                      stroke="var(--line-current)" strokeWidth={3}
                      dot={{ r: 3.5, fill: 'var(--line-current)', strokeWidth: 0 }}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                      connectNulls={false} />
                    <Line yAxisId="right" type="monotone" dataKey="Vols S-1"
                      stroke="var(--line-previous)" strokeDasharray="5 5" strokeWidth={1.5}
                      dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }} connectNulls={false} />
                  </>
                )}

                {weekData.lastDayWithData < 6 && (
                  <ReferenceLine
                    yAxisId="left"
                    x={DAYS[weekData.lastDayWithData]}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                    label={{ value: 'Dernière donnée', position: 'top', fill: '#ef4444', fontSize: 11 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ─── Card de droite : causes (S-1 ou N-1 réel) ou camembert de S (N-1 total seul) ─── */}
        <div className="theme-card p-5 rounded-lg xl:col-span-5">
          {useTotalOnlyPrev ? (
            <>
              <h3 className="text-base font-semibold mb-1 text-center text-primary">
                Répartition des Causes : S{selectedWeek} ({currentYear})
              </h3>
              <p className="text-xs theme-text-muted text-center mb-3">
                Détail {previousYear} non disponible dans les sources Eurocontrol.
              </p>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={95}
                      paddingAngle={2}
                      label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        color: 'var(--text-primary)',
                      }}
                      formatter={(value: number, name: string) =>
                        [`${value} min (${pieTotal > 0 ? ((value / pieTotal) * 100).toFixed(1) : 0}%)`, name]
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col gap-2 mt-3 text-xs">
                {pieData.map(d => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: d.color }} />
                      <span>{d.name}</span>
                    </span>
                    <span className="font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {d.value} min ({pieTotal > 0 ? ((d.value / pieTotal) * 100).toFixed(1) : 0}%)
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3 className="text-base font-semibold mb-3 text-center text-primary">
                Répartition des Causes de Retard (%)
              </h3>
              <div style={{ width: '100%', height: isMobile ? 280 : 340 }}>
                <ResponsiveContainer>
                  <BarChart
                    data={causesChartData}
                    layout="vertical"
                    barCategoryGap="30%"
                    margin={{ top: 20, right: isMobile ? 12 : 20, left: isMobile ? 4 : 20, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" horizontal={false} />
                    <XAxis
                      type="number" domain={[0, 100]} stroke="var(--text-muted)"
                      ticks={[0, 25, 50, 75, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--border-color)' }}
                    />
                    <YAxis
                      type="category" dataKey="name" stroke="var(--text-muted)"
                      tick={{ fontSize: isMobile ? 11 : 12, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      width={isMobile ? 76 : 96}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-hover)' }}
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        color: 'var(--text-primary)',
                      }}
                      formatter={(value) => `${value}%`}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Capacity" stackId="a" fill={CAUSE_COLORS.capacity} name="Capacity/Staffing" />
                    <Bar dataKey="Weather" stackId="a" fill={CAUSE_COLORS.weather} name="Weather" />
                    <Bar dataKey="Other" stackId="a" fill={CAUSE_COLORS.other} name="Other" />
                    <Bar dataKey="Disruption" stackId="a" fill={CAUSE_COLORS.disruption} name="Disruption" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default View4;