import React, { useState, useMemo, useEffect } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  computeDailyAnnualKPIs,
  computeWeekKPIs,
  getIsoYear,
  getLastWeekWithData,
  getWeekData,
  type AccData,
} from '../utils/dataHelpers';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';
import { WeeklyLegend } from './ChartLegends';
import { useIsMobile } from '../hooks/useIsMobile';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const formatDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
};

type ComparisonMode = 'S-1' | 'N-1';
type DisplayMode = 'combined' | 'delays' | 'traffic';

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

  return (
    <div className="tooltip" style={{ minWidth: 250 }}>
      <div className="grid-3-auto tooltip-title">
        <span>{label}</span>
        <span className="text-right font-mono" style={{ color: 'var(--brand-primary)' }}>
          S ({dateS})
        </span>
        <span className="text-right font-mono theme-text-muted">
          {prevLabel} ({dateS1})
        </span>
      </div>
      <div className="grid-3-auto-compact">
        {rows.map((row) => (
          <React.Fragment key={row.key}>
            <span className="font-medium" style={{ color: row.color }}>{row.label}</span>
            <span className="text-right font-mono tabular-nums">{valueMap[`${row.key} S`] ?? 0}</span>
            <span className="text-right font-mono tabular-nums theme-text-muted">
              {valueMap[`${row.key} S-1`] ?? 0}
            </span>
          </React.Fragment>
        ))}
        <div className="divider-y" style={{ gridColumn: 'span 3' }} />
        <span className="font-semibold">Total délai</span>
        <span className="text-right font-mono font-bold tabular-nums" style={{ color: 'var(--brand-primary)' }}>
          {totalS}
        </span>
        <span className="text-right font-mono font-semibold tabular-nums theme-text-muted">
          {totalS1}
        </span>
        <span className="theme-text-secondary">Vols</span>
        <span className="text-right font-mono tabular-nums">{valueMap['Vols S'] ?? 0}</span>
        <span className="text-right font-mono tabular-nums theme-text-muted">
          {valueMap['Vols S-1'] ?? 0}
        </span>
      </div>
    </div>
  );
};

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

  return (
    <div className="tooltip" style={{ minWidth: 230 }}>
      <div className="grid-3-auto tooltip-title">
        <span>{label}</span>
        <span className="text-right font-mono" style={{ color: 'var(--brand-primary)' }}>
          {currentYear} ({dateS})
        </span>
        <span className="text-right font-mono theme-text-muted">
          {previousYear} ({dateS1})
        </span>
      </div>
      <div className="grid-3-auto-compact">
        <span className="font-semibold">Délai total</span>
        <span className="text-right font-mono font-bold tabular-nums" style={{ color: 'var(--brand-primary)' }}>
          {valueMap['Total S'] ?? 0}
        </span>
        <span className="text-right font-mono font-semibold tabular-nums theme-text-muted">
          {valueMap['Total S-1'] ?? 0}
        </span>
        <span className="theme-text-secondary">Vols</span>
        <span className="text-right font-mono tabular-nums">{valueMap['Vols S'] ?? 0}</span>
        <span className="text-right font-mono tabular-nums theme-text-muted">
          {valueMap['Vols S-1'] ?? 0}
        </span>
      </div>
    </div>
  );
};

interface View4Props {
  data: AccData;
  isActive?: boolean;
}

const View4 = ({ data, isActive }: View4Props) => {
  const initialWeek = useMemo(() => getLastWeekWithData(data), [data]);
  const [selectedWeek, setSelectedWeek] = useState(initialWeek);
  const [display, setDisplay] = useState<DisplayMode>('combined');
  const isMobile = useIsMobile();
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('N-1');

  const prevLabel = comparisonMode === 'N-1' ? 'N-1' : 'S-1';
  const prevIsN1 = comparisonMode === 'N-1';

  useEffect(() => { setSelectedWeek(initialWeek); }, [initialWeek]);

  const weekData = useMemo(() => getWeekData(data, selectedWeek), [data, selectedWeek]);
  const weekPrevData = useMemo(() => {
    if (comparisonMode === 'S-1') return getWeekData(data, selectedWeek - 1);
    return getWeekData(data, selectedWeek, 'previous');
  }, [data, selectedWeek, comparisonMode]);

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

  const dailyAnnual = useMemo(() => computeDailyAnnualKPIs(data), [data]);

  // 4 dernières semaines finissant à selectedWeek (pour carte Moyenne 4 Semaines + tableau droite)
  const last4WeeksStats = useMemo(() => {
    const list = [];
    for (let w = Math.max(1, selectedWeek - 3); w <= selectedWeek; w++) {
      const wCur = getWeekData(data, w);
      const wPrev = getWeekData(data, w, 'previous');
      if (!wCur) continue;
      const maxD = wCur.lastDayWithData >= 0 ? wCur.lastDayWithData + 1 : 0;
      if (maxD === 0) continue;
      const wkKpis = computeWeekKPIs(wCur, wPrev, maxD);
      list.push({
        week: w,
        flights: wkKpis.flights,
        totalDelay: wkKpis.totalDelay,
        avgDelay: wkKpis.avgDelay,
        avgDelayPct: wkKpis.avgDelayPct,
        isCurrent: w === selectedWeek,
      });
    }
    const totFlights = list.reduce((s, r) => s + r.flights, 0);
    const totDelay = list.reduce((s, r) => s + r.totalDelay, 0);
    const avg4W = totFlights > 0 ? totDelay / totFlights : 0;
    const vsAnnualPct =
      dailyAnnual.avgDelay > 0 ? ((avg4W - dailyAnnual.avgDelay) / dailyAnnual.avgDelay) * 100 : 0;

    return { rows: list, avg4W, vsAnnualPct };
  }, [data, selectedWeek, dailyAnnual.avgDelay]);

  if (!weekData) {
    return (
      <div className="theme-card p-8 text-center theme-text-muted">
        Aucune donnée pour la semaine {selectedWeek}
      </div>
    );
  }

  const datesS = weekData.dates || [];
  const hasRealPrevCauses = !prevIsN1 || weekData.delaysPreviousYear?.isEstimated === false;
  const useTotalOnlyPrev = prevIsN1 && !hasRealPrevCauses;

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
      datesS,
      datesS1,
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

  const sumArr = (arr: (number | null)[] | undefined): number =>
    (arr || []).reduce<number>((a, b) => a + (b || 0), 0);

  const totalsS = {
    capacity: sumArr(weekData.delays.capacityStaffing),
    weather: sumArr(weekData.delays.weather),
    other: sumArr(weekData.delays.other),
    disruption: sumArr(weekData.delays.disruption),
  };
  const totalS = totalsS.capacity + totalsS.weather + totalsS.other + totalsS.disruption;
  const denomS = totalS || 1;

  const weekCauses = [
    { key: 'Capacity / Staffing', short: 'Capacity', value: totalsS.capacity, pct: (totalsS.capacity / denomS) * 100, color: CAUSE_COLORS.capacity },
    { key: 'Weather', short: 'Weather', value: totalsS.weather, pct: (totalsS.weather / denomS) * 100, color: CAUSE_COLORS.weather },
    { key: 'Other', short: 'Other', value: totalsS.other, pct: (totalsS.other / denomS) * 100, color: CAUSE_COLORS.other },
    { key: 'Disruption', short: 'Disruption', value: totalsS.disruption, pct: (totalsS.disruption / denomS) * 100, color: CAUSE_COLORS.disruption },
  ].sort((a, b) => b.value - a.value);

  const maxDelayDay = Math.max(
    1,
    ...dailyChartData.map(d => {
      const row = d as Record<string, any>;
      if (useTotalOnlyPrev) {
        return Math.max(row['Total S'] || 0, row['Total S-1'] || 0);
      }
      const s = (row['Capacity S'] || 0) + (row['Weather S'] || 0) + (row['Other S'] || 0) + (row['Disruption S'] || 0);
      const s1 = (row['Capacity S-1'] || 0) + (row['Weather S-1'] || 0) + (row['Other S-1'] || 0) + (row['Disruption S-1'] || 0);
      return Math.max(s, s1);
    })
  );
  const yLeftMax = Math.ceil(maxDelayDay / 500) * 500 || 500;
  const yLeftTicks = Array.from({ length: yLeftMax / 500 + 1 }, (_, i) => i * 500);

  const allFlights = dailyChartData
    .flatMap(d => [d['Vols S'], d['Vols S-1']])
    .filter((v): v is number => v !== null && v > 0);

  let yRightMin = 0;
  let yRightMax = 1000;
  let yRightTicks = [0, 500, 1000];
  if (allFlights.length > 0) {
    const min = Math.min(...allFlights);
    const max = Math.max(...allFlights);
    const padB = Math.max(100, min * 0.1);
    const padT = Math.max(100, max * 0.05);
    yRightMin = Math.floor(Math.max(0, min - padB) / 100) * 100;
    yRightMax = Math.ceil((max + padT) / 100) * 100;
    const range = yRightMax - yRightMin;
    let step = 100;
    if (range > 2000) step = 500;
    if (range > 5000) step = 1000;
    yRightTicks = [];
    for (let v = yRightMin; v <= yRightMax; v += step) yRightTicks.push(v);
    if (yRightTicks[yRightTicks.length - 1] < yRightMax) yRightTicks.push(yRightMax);
  }

  const maxDays = weekData.lastDayWithData + 1;
  const kpis = computeWeekKPIs(weekData, weekPrevData, maxDays);

  const availableWeeks = Object.keys(data.weekly || {})
    .map(Number)
    .filter(w => {
      const wd = getWeekData(data, w);
      return wd && wd.lastDayWithData >= 0;
    })
    .sort((a, b) => b - a);
  const minWeek = availableWeeks[availableWeeks.length - 1] ?? 1;
  const maxWeek = availableWeeks[0] ?? selectedWeek;

  const validDates = (weekData.dates || []).filter(Boolean);
  const weekRangeLabel =
    validDates.length > 0
      ? `${formatDate(validDates[0])} – ${formatDate(validDates[validDates.length - 1])}`
      : '';
  const lastDayName = weekData.lastDayWithData >= 0 ? DAYS[weekData.lastDayWithData] : 'Aucun';

  const showBars = display === 'combined' || display === 'delays';
  const showLines = display === 'combined' || display === 'traffic';

  const renderTrendPill = (pct: number, invertColors: boolean, suffix: string) => {
    const isPositive = invertColors ? pct <= 0 : pct >= 0;
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums w-fit"
        style={{
          color: isPositive ? 'var(--status-positive-fg)' : 'var(--status-negative-fg)',
          backgroundColor: isPositive ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
        }}
      >
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
          {pct >= 0 ? 'trending_up' : 'trending_down'}
        </span>
        <span>{pct >= 0 ? '+' : ''}{pct.toFixed(1)}% {suffix}</span>
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {/* Barre de contrôle semaine + comparaison */}
      <div className="theme-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedWeek(w => Math.max(minWeek, w - 1))}
              disabled={selectedWeek <= minWeek}
              aria-label="Semaine précédente"
              className="control-surface w-8 h-8 inline-flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_left</span>
            </button>
            <select
              aria-label="Semaine à analyser"
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(Number(e.target.value))}
              className="h-8 px-2.5 text-xs sm:text-[13px] font-semibold rounded-[8px] border cursor-pointer font-mono"
              style={{
                backgroundColor: 'var(--bg-card-alt)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-color)',
              }}
            >
              {availableWeeks.map(w => (
                <option key={w} value={w}>Semaine {w}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectedWeek(w => Math.min(maxWeek, w + 1))}
              disabled={selectedWeek >= maxWeek}
              aria-label="Semaine suivante"
              className="control-surface w-8 h-8 inline-flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
            </button>
          </div>

          <div className="segmented-track text-xs" role="group" aria-label="Période de comparaison">
            {([
              { id: 'N-1', label: `vs S${selectedWeek} N-1`, shortLabel: 'vs N-1' },
              { id: 'S-1', label: `vs S-1 (S${Math.max(1, selectedWeek - 1)})`, shortLabel: 'vs S-1' },
            ] as { id: ComparisonMode; label: string; shortLabel: string }[]).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setComparisonMode(opt.id)}
                className={`segmented-btn ${comparisonMode === opt.id ? 'segmented-btn-active' : ''}`}
              >
                <span className="hidden sm:inline">{opt.label}</span>
                <span className="sm:hidden">{opt.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs theme-text-secondary font-mono tabular-nums">
          {weekRangeLabel && <span>{weekRangeLabel}</span>}
          <span className="hidden sm:inline theme-text-muted">•</span>
          <span className="theme-text-muted">
            Jusqu’au <strong className="text-primary">{lastDayName}</strong>
          </span>
        </div>
      </div>

      {/* 4 KPI Semaine (Stitch FocusHebdo) */}
      <section
        aria-label={`Indicateurs Semaine ${selectedWeek}`}
        className="rounded-[12px] p-3 sm:p-4 border theme-border"
        style={{ backgroundColor: 'var(--bg-annual-band)' }}
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 items-stretch gap-3 sm:gap-4">
          <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Vols Semaine {selectedWeek}
            </h2>
            <div className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums text-primary">
              {kpis.flights.toLocaleString('fr-FR')}
            </div>
            <div>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: kpis.flightsPct >= 0 ? 'var(--badge-info-bg)' : 'var(--status-negative-bg)',
                  color: kpis.flightsPct >= 0 ? 'var(--badge-info-fg)' : 'var(--status-negative-fg)',
                }}
              >
                {kpis.flightsPct >= 0 ? '+' : ''}{kpis.flightsPct.toFixed(1)}% vs {prevLabel}
              </span>
            </div>
          </article>

          <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Délai Total S{selectedWeek}
            </h2>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span
                className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums"
                style={{ color: kpis.delayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
              >
                {kpis.totalDelay.toLocaleString('fr-FR')}
              </span>
              <span className="text-xs sm:text-sm theme-text-muted">min</span>
            </div>
            <div>{renderTrendPill(kpis.delayPct, true, `vs ${prevLabel}`)}</div>
          </article>

          <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Délai Moyen S{selectedWeek}
            </h2>
            <div className="flex items-baseline gap-1.5">
              <span
                className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums"
                style={{ color: kpis.avgDelayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
              >
                {kpis.avgDelay.toFixed(2)}
              </span>
              <span className="text-xs sm:text-sm theme-text-muted">min</span>
            </div>
            <div>{renderTrendPill(kpis.avgDelayPct, true, `vs ${prevLabel}`)}</div>
          </article>

          <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Moyenne 4 Semaines
            </h2>
            <div className="flex items-baseline gap-1.5">
              <span
                className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums"
                style={{ color: last4WeeksStats.vsAnnualPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
              >
                {last4WeeksStats.avg4W.toFixed(2)}
              </span>
              <span className="text-xs sm:text-sm theme-text-muted">min</span>
            </div>
            <div>{renderTrendPill(last4WeeksStats.vsAnnualPct, true, `vs moy. ${currentYear}`)}</div>
          </article>
        </div>
      </section>

      {/* Grille 7 / 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 sm:gap-6">
        {/* Gauche (7 cols) : Comparatif journalier */}
        <section className="lg:col-span-7 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
                Comparatif Journalier — S{selectedWeek}
              </h2>
              <p className="text-xs sm:text-[13px] mt-0.5 theme-text-secondary">
                Délai (min) par cause et volume de vols · S{selectedWeek} ({currentYear}) vs{' '}
                {prevIsN1 ? `S${selectedWeek} N-1 (${previousYear})` : `S${selectedWeek - 1}`}
              </p>
            </div>

            <div className="segmented-track text-xs shrink-0" role="group" aria-label="Métrique affichée">
              {([
                { id: 'combined', label: 'Combiné' },
                { id: 'delays', label: 'Délais' },
                { id: 'traffic', label: 'Trafic' },
              ] as { id: DisplayMode; label: string }[]).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDisplay(opt.id)}
                  className={`segmented-btn ${display === opt.id ? 'segmented-btn-active' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </header>

          <div style={{ width: '100%', height: isMobile ? 250 : 330 }}>
            <ResponsiveContainer>
              <ComposedChart data={dailyChartData} barCategoryGap="20%" barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="var(--text-muted)"
                  tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickFormatter={(v) => (isMobile ? String(v).slice(0, 3) : v)}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--outline-strong)' }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="var(--text-muted)"
                  domain={[0, yLeftMax]}
                  ticks={yLeftTicks}
                  tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={false}
                  width={isMobile ? 40 : 48}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="var(--text-muted)"
                  domain={[yRightMin, yRightMax]}
                  ticks={yRightTicks}
                  tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={false}
                  width={isMobile ? 42 : 50}
                />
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
                    <Bar yAxisId="left" dataKey="Total S" fill={CAUSE_COLORS.capacity} radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar yAxisId="left" dataKey="Total S-1" fill={CAUSE_COLORS_PREV.capacity} radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </>
                )}

                {showBars && !useTotalOnlyPrev && (
                  <>
                    <Bar yAxisId="left" dataKey="Capacity S" stackId="S" fill={CAUSE_COLORS.capacity} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Weather S" stackId="S" fill={CAUSE_COLORS.weather} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Other S" stackId="S" fill={CAUSE_COLORS.other} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Disruption S" stackId="S" fill={CAUSE_COLORS.disruption} radius={[3, 3, 0, 0]} maxBarSize={24} />

                    <Bar yAxisId="left" dataKey="Capacity S-1" stackId="S1" fill={CAUSE_COLORS_PREV.capacity} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Weather S-1" stackId="S1" fill={CAUSE_COLORS_PREV.weather} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Other S-1" stackId="S1" fill={CAUSE_COLORS_PREV.other} maxBarSize={24} />
                    <Bar yAxisId="left" dataKey="Disruption S-1" stackId="S1" fill={CAUSE_COLORS_PREV.disruption} radius={[3, 3, 0, 0]} maxBarSize={24} />
                  </>
                )}

                {showLines && (
                  <>
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="Vols S"
                      stroke="var(--line-current)"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: 'var(--line-current)', strokeWidth: 0 }}
                      activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                      connectNulls={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="Vols S-1"
                      stroke="var(--line-previous)"
                      strokeDasharray="5 4"
                      strokeWidth={1.5}
                      dot={false}
                      activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                      connectNulls={false}
                    />
                  </>
                )}

                {weekData.lastDayWithData < 6 && (
                  <ReferenceLine
                    yAxisId="left"
                    x={DAYS[weekData.lastDayWithData]}
                    stroke="var(--status-negative)"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                    label={{ value: 'Dernière donnée', position: 'top', fill: 'var(--status-negative)', fontSize: 10 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Droite (5 cols) : 4 Dernières Semaines + Causes S */}
        <section className="lg:col-span-5 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              4 Dernières Semaines
            </h2>

            {/* Desktop : tableau 4 colonnes */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b theme-border">
                    <th className="py-2 text-xs font-semibold theme-text-secondary">Semaine</th>
                    <th className="py-2 text-xs font-semibold theme-text-secondary text-right">Vols</th>
                    <th className="py-2 text-xs font-semibold theme-text-secondary text-right">Moy./Vol</th>
                    <th className="py-2 text-xs font-semibold theme-text-secondary text-right">vs N-1</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {last4WeeksStats.rows.map(row => {
                    const isBetter = row.avgDelayPct <= 0;
                    const highlightBg = row.isCurrent
                      ? isBetter
                        ? 'var(--status-positive-bg)'
                        : 'var(--status-negative-bg)'
                      : undefined;
                    const highlightFg = row.isCurrent
                      ? isBetter
                        ? 'var(--status-positive-fg)'
                        : 'var(--status-negative-fg)'
                      : undefined;

                    return (
                      <tr
                        key={row.week}
                        onClick={() => setSelectedWeek(row.week)}
                        className="cursor-pointer transition-colors"
                        style={highlightBg ? { backgroundColor: highlightBg, color: highlightFg } : undefined}
                      >
                        <td className="py-2.5 px-1 font-mono text-xs font-semibold">S{row.week}</td>
                        <td className="py-2.5 font-mono text-xs text-right tabular-nums">
                          {row.flights.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 font-mono text-xs text-right tabular-nums">
                          {row.avgDelay.toFixed(2)} min
                        </td>
                        <td
                          className="py-2.5 px-1 font-mono text-xs font-semibold text-right tabular-nums"
                          style={
                            !row.isCurrent
                              ? { color: isBetter ? 'var(--status-positive)' : 'var(--status-negative)' }
                              : undefined
                          }
                        >
                          {row.avgDelayPct >= 0 ? '+' : ''}{row.avgDelayPct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile : cartes compactes */}
            <div className="sm:hidden flex flex-col gap-1.5">
              {last4WeeksStats.rows.map(row => {
                const isBetter = row.avgDelayPct <= 0;
                const bg = row.isCurrent
                  ? isBetter
                    ? 'var(--status-positive-bg)'
                    : 'var(--status-negative-bg)'
                  : 'var(--bg-card-alt)';
                const fg = row.isCurrent
                  ? isBetter
                    ? 'var(--status-positive-fg)'
                    : 'var(--status-negative-fg)'
                  : 'var(--text-primary)';

                return (
                  <button
                    key={row.week}
                    type="button"
                    onClick={() => setSelectedWeek(row.week)}
                    className="p-2.5 rounded-[8px] flex items-center justify-between text-left"
                    style={{ backgroundColor: bg, color: fg }}
                  >
                    <span className="font-mono text-xs tabular-nums">
                      S{row.week} · {row.avgDelay.toFixed(2)} min/vol
                    </span>
                    <span
                      className="font-mono text-xs font-semibold tabular-nums"
                      style={
                        !row.isCurrent
                          ? { color: isBetter ? 'var(--status-positive)' : 'var(--status-negative)' }
                          : undefined
                      }
                    >
                      {row.avgDelayPct >= 0 ? '+' : ''}{row.avgDelayPct.toFixed(1)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Répartition des causes de la semaine S */}
          <div className="border-t theme-border pt-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-primary">
                Causes S{selectedWeek} ({currentYear})
              </span>
              <span className="font-mono theme-text-muted tabular-nums">
                {totalS.toLocaleString('fr-FR')} min
              </span>
            </div>

            <div
              className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5"
              style={{ backgroundColor: 'var(--bg-container-high)' }}
            >
              {totalS > 0 &&
                weekCauses.map(c => (
                  <div
                    key={c.key}
                    style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                    title={`${c.key} : ${c.value.toLocaleString('fr-FR')} min (${c.pct.toFixed(0)}%)`}
                  />
                ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {weekCauses.map(c => (
                <div
                  key={c.key}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px]"
                  style={{ backgroundColor: 'var(--bg-card-alt)' }}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="text-xs text-primary truncate">{c.short}</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-primary tabular-nums ml-1">
                    {totalS > 0 ? `${c.pct.toFixed(0)}%` : '0%'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default View4;
