import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { getDataIsoYear, getIsoWeeksInYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';

type HeatmapMetric = 'avgDelay' | 'totalDelay' | 'flights';
type HeatLevel = 'better-2' | 'better-1' | 'neutral' | 'worse-1' | 'worse-2' | 'empty';

const DAYS_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const DAYS_LETTER = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTHS_SHORT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
const MONTHS_FULL = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const METRIC_OPTIONS: { id: HeatmapMetric; label: string }[] = [
  { id: 'avgDelay', label: 'Délai/Vol' },
  { id: 'totalDelay', label: 'Délai total' },
  { id: 'flights', label: 'Vols' },
];

const LEVEL_BG: Record<HeatLevel, string> = {
  'better-2': 'var(--heat-better-2)',
  'better-1': 'var(--heat-better-1)',
  'neutral': 'var(--heat-neutral)',
  'worse-1': 'var(--heat-worse-1)',
  'worse-2': 'var(--heat-worse-2)',
  'empty': 'var(--heat-empty)',
};

const formatDateFr = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatShortDateFr = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
};

function getIsoWeekDateStr(isoYear: number, week: number, dayIdx: number): string {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const target = new Date(jan4.getTime());
  target.setUTCDate(jan4.getUTCDate() - (jan4Day - 1) + (week - 1) * 7 + dayIdx);
  return target.toISOString().slice(0, 10);
}

interface CauseValues {
  cap: number;
  wea: number;
  oth: number;
  dis: number;
}

interface DayCell {
  key: string;
  week: number;
  dayIdx: number;
  date: string;
  hasData: boolean;
  hasPrevBaseline: boolean;
  flightsN: number;
  flightsN1: number;
  delayN: number;
  delayN1: number;
  avgDelayN: number;
  avgDelayN1: number;
  causesN: CauseValues;
  causesN1: CauseValues | null;
  valN: number;
  valN1: number;
  gapPct: number | null;
  level: HeatLevel;
}

function classifyDay(
  metric: HeatmapMetric,
  hasData: boolean,
  flightsN1: number,
  valN: number,
  valN1: number
): { gapPct: number | null; level: HeatLevel } {
  if (!hasData) return { gapPct: null, level: 'empty' };

  const hasPrevBaseline = metric === 'flights' ? flightsN1 > 0 : (flightsN1 > 0 || valN1 > 0);
  if (!hasPrevBaseline) return { gapPct: null, level: 'empty' };

  if (metric === 'flights') {
    const gap = ((valN - valN1) / valN1) * 100;
    if (gap >= 10) return { gapPct: gap, level: 'better-2' };
    if (gap > 2) return { gapPct: gap, level: 'better-1' };
    if (gap >= -2) return { gapPct: gap, level: 'neutral' };
    if (gap > -10) return { gapPct: gap, level: 'worse-1' };
    return { gapPct: gap, level: 'worse-2' };
  }

  if (valN === 0 && valN1 === 0) return { gapPct: 0, level: 'neutral' };
  if (valN1 === 0 && valN > 0) return { gapPct: null, level: 'worse-2' };

  const gap = ((valN - valN1) / valN1) * 100;
  if (gap <= -25) return { gapPct: gap, level: 'better-2' };
  if (gap < -5) return { gapPct: gap, level: 'better-1' };
  if (gap <= 5) return { gapPct: gap, level: 'neutral' };
  if (gap < 25) return { gapPct: gap, level: 'worse-1' };
  return { gapPct: gap, level: 'worse-2' };
}

function formatMetricValue(metric: HeatmapMetric, value: number): string {
  if (metric === 'avgDelay') return `${value.toFixed(2)} min/vol`;
  if (metric === 'totalDelay') return `${Math.round(value).toLocaleString('fr-FR')} min`;
  return `${Math.round(value).toLocaleString('fr-FR')} vols`;
}

function computePct(n: number, n1: number): number | null {
  if (n1 <= 0) return n === 0 ? 0 : null;
  return ((n - n1) / n1) * 100;
}

interface DayDetailPanelProps {
  cell: DayCell;
  currentYear: number;
  previousYear: number;
  onClose: () => void;
  inAltSurface?: boolean;
}

const DayDetailPanel = ({ cell, currentYear, previousYear, onClose, inAltSurface = false }: DayDetailPanelProps) => {
  const flightsPct = computePct(cell.flightsN, cell.flightsN1);
  const delayPct = computePct(cell.delayN, cell.delayN1);
  const avgDelayPct = computePct(cell.avgDelayN, cell.avgDelayN1);

  const metrics = [
    {
      label: 'Vols',
      valN: cell.flightsN.toLocaleString('fr-FR'),
      valN1: cell.flightsN1 > 0 ? cell.flightsN1.toLocaleString('fr-FR') : 'N/A',
      pct: flightsPct,
      invert: false,
    },
    {
      label: 'Délai total',
      valN: `${cell.delayN.toLocaleString('fr-FR')} min`,
      valN1: cell.hasPrevBaseline ? `${cell.delayN1.toLocaleString('fr-FR')} min` : 'N/A',
      pct: delayPct,
      invert: true,
    },
    {
      label: 'Délai moyen / vol',
      valN: `${cell.avgDelayN.toFixed(2)} min`,
      valN1: cell.hasPrevBaseline ? `${cell.avgDelayN1.toFixed(2)} min` : 'N/A',
      pct: avgDelayPct,
      invert: true,
    },
  ];

  const hasPrevCauses = cell.causesN1 !== null;
  const causesData = [
    { name: 'Capacity/Staffing', valN: cell.causesN.cap, valN1: cell.causesN1?.cap ?? 0, color: CAUSE_COLORS.capacity, colorPrev: CAUSE_COLORS_PREV.capacity },
    { name: 'Weather', valN: cell.causesN.wea, valN1: cell.causesN1?.wea ?? 0, color: CAUSE_COLORS.weather, colorPrev: CAUSE_COLORS_PREV.weather },
    { name: 'Other', valN: cell.causesN.oth, valN1: cell.causesN1?.oth ?? 0, color: CAUSE_COLORS.other, colorPrev: CAUSE_COLORS_PREV.other },
    { name: 'Disruption', valN: cell.causesN.dis, valN1: cell.causesN1?.dis ?? 0, color: CAUSE_COLORS.disruption, colorPrev: CAUSE_COLORS_PREV.disruption },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2 pb-3 border-b theme-border">
        <div>
          <h4 className="font-headline text-base font-semibold text-primary">
            {DAYS_FULL[cell.dayIdx]} {formatDateFr(cell.date)}
          </h4>
          <p className="font-mono text-xs theme-text-muted mt-0.5 tabular-nums">
            Semaine {cell.week}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le détail du jour"
          className="control-surface w-8 h-8 inline-flex items-center justify-center shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-5 space-y-2">
          {metrics.map(m => {
            const isPositive = m.pct === null ? null : (m.invert ? m.pct <= 0 : m.pct >= 0);
            const pillColor = isPositive === null
              ? 'var(--text-muted)'
              : isPositive
                ? 'var(--status-positive-fg)'
                : 'var(--status-negative-fg)';
            const pillBg = isPositive === null
              ? 'var(--bg-card)'
              : isPositive
                ? 'var(--status-positive-bg)'
                : 'var(--status-negative-bg)';

            return (
              <div
                key={m.label}
                className={inAltSurface ? 'px-3 py-2.5 rounded-[8px]' : 'theme-card-alt px-3 py-2.5 rounded-[8px]'}
                style={inAltSurface ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium theme-text-secondary">{m.label}</span>
                  {m.pct !== null && (
                    <span className="status-pill font-mono" style={{ color: pillColor, backgroundColor: pillBg }}>
                      {m.pct >= 0 ? '+' : ''}{m.pct.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
                  <span className="font-mono text-sm font-bold text-primary">
                    {currentYear} : {m.valN}
                  </span>
                  <span className="font-mono text-xs theme-text-muted">
                    {previousYear} : {m.valN1}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="md:col-span-7 pt-2 md:pt-0 border-t md:border-t-0 md:border-l theme-border md:pl-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h5 className="text-xs font-semibold text-primary">
              Détail par cause ({currentYear}{hasPrevCauses ? ` vs ${previousYear}` : ''})
            </h5>
            <span className="font-mono text-xs theme-text-muted tabular-nums">
              {cell.delayN.toLocaleString('fr-FR')} min
            </span>
          </div>

          {cell.delayN === 0 && (!hasPrevCauses || cell.delayN1 === 0) ? (
            <div
              className={inAltSurface ? 'px-3 py-4 rounded-[8px] text-xs text-center theme-text-muted' : 'theme-card-alt px-3 py-4 rounded-[8px] text-xs text-center theme-text-muted'}
              style={inAltSurface ? { backgroundColor: 'var(--bg-card)' } : undefined}
            >
              Aucun retard enregistré ce jour.
            </div>
          ) : (
            <>
              <div style={{ width: '100%', height: hasPrevCauses ? 168 : 148 }}>
                <ResponsiveContainer>
                  <BarChart
                    data={causesData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
                    barCategoryGap="22%"
                  >
                    <XAxis
                      type="number"
                      stroke="var(--text-muted)"
                      tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--outline-strong)' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="var(--text-muted)"
                      width={112}
                      tick={{ fontSize: 11, fontWeight: 500 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-hover)' }}
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        fontSize: 12,
                        color: 'var(--text-primary)',
                      }}
                      formatter={(value: number) => [`${value} min`, 'Délai']}
                    />
                    <Bar dataKey="valN" name={`${currentYear}`} radius={[0, 4, 4, 0]} maxBarSize={14}>
                      {causesData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                    {hasPrevCauses && (
                      <Bar dataKey="valN1" name={`${previousYear}`} radius={[0, 4, 4, 0]} maxBarSize={14}>
                        {causesData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.colorPrev} />
                        ))}
                      </Bar>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 mt-2 text-xs tabular-nums">
                {causesData.map(c => {
                  const pct = cell.delayN > 0 ? (c.valN / cell.delayN) * 100 : 0;
                  return (
                    <div key={c.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 theme-text-secondary">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span>{c.name}</span>
                      </span>
                      <span className="font-mono text-primary font-medium">
                        {c.valN.toLocaleString('fr-FR')} min
                        <span className="theme-text-muted ml-1">({pct.toFixed(0)}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>

              {!hasPrevCauses && (
                <p className="text-xs theme-text-muted mt-2">
                  Détail par cause {previousYear} non disponible.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface View6Props {
  data: AccData;
  isActive?: boolean;
}

const View6 = ({ data }: View6Props) => {
  const [metric, setMetric] = useState<HeatmapMetric>('avgDelay');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);

  const currentYear = getDataIsoYear(data);
  const previousYear = currentYear - 1;

  useEffect(() => {
    if (!pinnedKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedKey(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pinnedKey]);

  const { weekNums, weekMonthLabels, cellMap, dateToCell, daysWithData, stats, latestMonthIdx } = useMemo(() => {
    const weekly = data.weekly || {};
    const hasWeek53 = Boolean(
      weekly['53'] &&
      (weekly['53'].flights || []).some(f => (f || 0) > 0)
    );
    const totalWeeks = hasWeek53 ? 53 : getIsoWeeksInYear(currentYear);
    const wks = Array.from({ length: totalWeeks }, (_, i) => i + 1);

    const map = new Map<string, DayCell>();
    const byDate = new Map<string, DayCell>();
    const monthLabels: string[] = [];
    let lastShownMonth = -1;
    let better = 0;
    let neutral = 0;
    let worse = 0;
    let countData = 0;
    let maxMonthWithData = 0;

    for (const w of wks) {
      const wk = weekly[String(w)];
      const thursdayDate = wk?.dates?.[3] || getIsoWeekDateStr(currentYear, w, 3);
      const mIdx = Number(thursdayDate.slice(5, 7)) - 1;
      const yNum = Number(thursdayDate.slice(0, 4));
      if (yNum === currentYear && mIdx >= 0 && mIdx <= 11 && mIdx !== lastShownMonth) {
        monthLabels.push(MONTHS_SHORT[mIdx]);
        lastShownMonth = mIdx;
      } else {
        monthLabels.push('');
      }

      for (let d = 0; d < 7; d++) {
        const key = `${w}-${d}`;
        const rawDate = wk?.dates?.[d] || '';
        const date = rawDate || getIsoWeekDateStr(currentYear, w, d);
        const flightsN = wk?.flights?.[d] || 0;
        const flightsN1 = wk?.flightsPreviousYear?.[d] || 0;
        const delayN = wk?.delays?.total?.[d] || 0;
        const delayN1 = wk?.delaysPreviousYear?.total?.[d] || 0;
        const avgDelayN = flightsN > 0 ? delayN / flightsN : 0;
        const avgDelayN1 = flightsN1 > 0 ? delayN1 / flightsN1 : 0;

        const causesN: CauseValues = {
          cap: wk?.delays?.capacityStaffing?.[d] || 0,
          wea: wk?.delays?.weather?.[d] || 0,
          oth: wk?.delays?.other?.[d] || 0,
          dis: wk?.delays?.disruption?.[d] || 0,
        };

        const hasRealPrevCauses = wk?.delaysPreviousYear?.isEstimated === false;
        const causesN1: CauseValues | null = hasRealPrevCauses
          ? {
              cap: wk?.delaysPreviousYear?.capacityStaffing?.[d] || 0,
              wea: wk?.delaysPreviousYear?.weather?.[d] || 0,
              oth: wk?.delaysPreviousYear?.other?.[d] || 0,
              dis: wk?.delaysPreviousYear?.disruption?.[d] || 0,
            }
          : null;

        const hasData = Boolean(rawDate) && flightsN > 0;
        if (hasData) {
          countData++;
          if (Number(date.slice(0, 4)) === currentYear) {
            const dm = Number(date.slice(5, 7)) - 1;
            if (dm > maxMonthWithData) maxMonthWithData = dm;
          }
        }
        const hasPrevBaseline = flightsN1 > 0 || delayN1 > 0;

        let valN = 0;
        let valN1 = 0;
        if (metric === 'avgDelay') {
          valN = avgDelayN;
          valN1 = avgDelayN1;
        } else if (metric === 'totalDelay') {
          valN = delayN;
          valN1 = delayN1;
        } else {
          valN = flightsN;
          valN1 = flightsN1;
        }

        const { gapPct, level } = classifyDay(metric, hasData, flightsN1, valN, valN1);
        if (level === 'better-1' || level === 'better-2') better++;
        else if (level === 'neutral') neutral++;
        else if (level === 'worse-1' || level === 'worse-2') worse++;

        const cellObj: DayCell = {
          key,
          week: w,
          dayIdx: d,
          date,
          hasData,
          hasPrevBaseline,
          flightsN,
          flightsN1,
          delayN,
          delayN1,
          avgDelayN,
          avgDelayN1,
          causesN,
          causesN1,
          valN,
          valN1,
          gapPct,
          level,
        };
        map.set(key, cellObj);
        if (date) byDate.set(date, cellObj);
      }
    }

    return {
      weekNums: wks,
      weekMonthLabels: monthLabels,
      cellMap: map,
      dateToCell: byDate,
      daysWithData: countData,
      stats: { better, neutral, worse },
      latestMonthIdx: maxMonthWithData,
    };
  }, [data, currentYear, metric]);

  const [selectedMobileMonth, setSelectedMobileMonth] = useState<number>(latestMonthIdx);
  useEffect(() => {
    setSelectedMobileMonth(latestMonthIdx);
  }, [latestMonthIdx]);

  // Grille mensuelle mobile (offset L=0..D=6 + jours du mois)
  const mobileMonthGrid = useMemo(() => {
    const first = new Date(Date.UTC(currentYear, selectedMobileMonth, 1));
    const daysInMonth = new Date(Date.UTC(currentYear, selectedMobileMonth + 1, 0)).getUTCDate();
    const offset = (first.getUTCDay() + 6) % 7;

    const cells: Array<{ dayNum: number | null; dateStr: string; cell: DayCell | null }> = [];
    for (let i = 0; i < offset; i++) {
      cells.push({ dayNum: null, dateStr: '', cell: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(selectedMobileMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateStr = `${currentYear}-${mm}-${dd}`;
      cells.push({ dayNum: d, dateStr, cell: dateToCell.get(dateStr) ?? null });
    }
    return cells;
  }, [currentYear, selectedMobileMonth, dateToCell]);

  const hoveredCell = hoveredKey ? cellMap.get(hoveredKey) ?? null : null;
  const pinnedCell = pinnedKey ? cellMap.get(pinnedKey) ?? null : null;

  const isPositiveLevel = (lvl: HeatLevel) => lvl === 'better-1' || lvl === 'better-2';
  const isNegativeLevel = (lvl: HeatLevel) => lvl === 'worse-1' || lvl === 'worse-2';

  const renderCellButton = (cell: DayCell, sizeClass: string) => {
    const isPinned = pinnedKey === cell.key;
    const isEmpty = cell.level === 'empty';
    const labelDate = cell.date ? ` ${formatShortDateFr(cell.date)}` : '';
    const ariaLabel = cell.hasData
      ? `${DAYS_FULL[cell.dayIdx]}${labelDate} (S${cell.week}) : ${formatMetricValue(metric, cell.valN)} contre ${formatMetricValue(metric, cell.valN1)}`
      : `${DAYS_FULL[cell.dayIdx]}${labelDate} (S${cell.week}) : aucune donnée`;

    return (
      <button
        key={cell.key}
        type="button"
        disabled={!cell.hasData}
        onClick={() => cell.hasData && setPinnedKey(prev => (prev === cell.key ? null : cell.key))}
        onMouseEnter={() => cell.hasData && setHoveredKey(cell.key)}
        onMouseLeave={() => setHoveredKey(null)}
        onFocus={() => cell.hasData && setHoveredKey(cell.key)}
        onBlur={() => setHoveredKey(null)}
        aria-label={ariaLabel}
        aria-pressed={isPinned}
        title={ariaLabel}
        className={`heatmap-cell ${sizeClass} ${isPinned ? 'heatmap-cell-selected' : ''} focus:outline-none`}
        style={{
          backgroundColor: LEVEL_BG[cell.level],
          boxShadow: isEmpty ? 'inset 0 0 0 1px var(--border-subtle)' : undefined,
          cursor: cell.hasData ? 'pointer' : 'default',
        }}
      />
    );
  };

  return (
    <div className="space-y-6">
      <div className="theme-card p-4 sm:p-6 flex flex-col gap-4">
        {/* En-tête + sélecteur de métrique */}
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div className="flex items-center flex-wrap gap-3">
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              Heatmap Journalière {currentYear}
            </h2>
            <div className="segmented-track text-xs" role="group" aria-label="Métrique de la heatmap">
              {METRIC_OPTIONS.map(opt => {
                const isActive = metric === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMetric(opt.id)}
                    aria-pressed={isActive}
                    className={`segmented-btn ${isActive ? 'segmented-btn-active' : ''}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sélecteur de mois sur Mobile */}
          <select
            aria-label="Mois affiché"
            value={selectedMobileMonth}
            onChange={(e) => setSelectedMobileMonth(Number(e.target.value))}
            className="md:hidden h-8 px-2.5 text-xs font-semibold rounded-[8px] border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-card-alt)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-color)',
            }}
          >
            {MONTHS_FULL.map((name, idx) => (
              <option key={name} value={idx}>
                {name} {currentYear}
              </option>
            ))}
          </select>
        </div>

        {/* Desktop (>= 768px) : labels mois + 7 lignes × 52/53 semaines */}
        <div className="hidden md:block">
          <div
            className="grid gap-1 mb-1 items-center"
            style={{ gridTemplateColumns: `28px repeat(${weekNums.length}, minmax(0, 1fr))` }}
          >
            <span />
            {weekNums.map((w, idx) => (
              <span
                key={w}
                className="font-mono text-[10px] theme-text-muted whitespace-nowrap"
              >
                {weekMonthLabels[idx]}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {DAYS_LETTER.map((dayLetter, d) => (
              <div
                key={d}
                className="grid gap-1 items-center"
                style={{ gridTemplateColumns: `28px repeat(${weekNums.length}, minmax(0, 1fr))` }}
              >
                <span className="font-mono text-[11px] font-medium theme-text-muted text-right pr-1.5">
                  {dayLetter}
                </span>
                {weekNums.map(w => {
                  const cell = cellMap.get(`${w}-${d}`)!;
                  return renderCellButton(cell, 'w-full aspect-square');
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Mobile (< 768px) : calendrier mensuel 7 colonnes */}
        <div className="md:hidden flex flex-col gap-2">
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {DAYS_LETTER.map((letter, idx) => (
              <span key={idx} className="font-mono text-[11px] font-semibold theme-text-muted">
                {letter}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {mobileMonthGrid.map((item, idx) => {
              if (item.dayNum === null) {
                return <div key={`empty-${idx}`} />;
              }
              const cell = item.cell;
              const hasData = Boolean(cell?.hasData);
              const level: HeatLevel = cell ? cell.level : 'empty';
              const isPinned = cell ? pinnedKey === cell.key : false;

              return (
                <button
                  key={item.dateStr}
                  type="button"
                  disabled={!hasData}
                  onClick={() => cell && hasData && setPinnedKey(prev => (prev === cell.key ? null : cell.key))}
                  aria-label={
                    cell && hasData
                      ? `${formatDateFr(item.dateStr)} : ${formatMetricValue(metric, cell.valN)}`
                      : `${formatDateFr(item.dateStr)} : aucune donnée`
                  }
                  className={`heatmap-cell h-9 rounded-[6px] font-mono text-xs font-semibold tabular-nums ${
                    isPinned ? 'heatmap-cell-selected' : ''
                  }`}
                  style={{
                    backgroundColor: LEVEL_BG[level],
                    color:
                      level === 'better-2' || level === 'worse-2'
                        ? '#FFFFFF'
                        : level === 'empty'
                          ? '#9CA3AF'
                          : 'var(--text-primary)',
                    boxShadow: level === 'empty' ? 'inset 0 0 0 1px var(--border-subtle)' : undefined,
                    cursor: hasData ? 'pointer' : 'default',
                  }}
                >
                  {item.dayNum}
                </button>
              );
            })}
          </div>
        </div>

        {/* Légende */}
        <div className="legend-bar pt-3 border-t theme-border">
          <span className="text-xs theme-text-muted">Mieux</span>
          <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: LEVEL_BG['better-2'] }} title="Très favorable" />
          <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: LEVEL_BG['better-1'] }} title="Favorable" />
          <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: LEVEL_BG['neutral'] }} title="Stable" />
          <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: LEVEL_BG['worse-1'] }} title="Dégradé" />
          <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: LEVEL_BG['worse-2'] }} title="Fortement dégradé" />
          <span className="text-xs theme-text-muted">Moins bien</span>
          <span className="border-l h-3.5 mx-1" style={{ borderColor: 'var(--border-color)' }} />
          <span className="legend-chip">
            <span
              className="w-3.5 h-3.5 rounded-sm inline-flex items-center justify-center"
              style={{
                backgroundColor: LEVEL_BG['empty'],
                boxShadow: 'inset 0 0 0 1px var(--border-subtle)',
              }}
            />
            <span className="text-xs theme-text-muted">Donnée absente</span>
          </span>
        </div>

        {/* Zone aperçu / détail extensible sous la heatmap (Desktop >= 768px) */}
        <div className="hidden md:block">
          {pinnedCell && pinnedCell.hasData ? (
            <div className="theme-card-alt p-4 rounded-[8px]" aria-label="Détail de la journée sélectionnée">
              <DayDetailPanel
                cell={pinnedCell}
                currentYear={currentYear}
                previousYear={previousYear}
                onClose={() => setPinnedKey(null)}
                inAltSurface
              />
            </div>
          ) : (
            <div className="theme-card-alt px-4 py-2.5 rounded-[8px] min-h-[44px] flex flex-wrap items-center justify-between gap-3 text-xs">
              {hoveredCell && hoveredCell.hasData ? (
                <>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-primary">
                      {DAYS_FULL[hoveredCell.dayIdx]} {formatShortDateFr(hoveredCell.date)}
                    </span>
                    <span className="font-mono theme-text-muted tabular-nums">S{hoveredCell.week}</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap tabular-nums">
                    <span className="theme-text-secondary font-mono">
                      {currentYear} : <strong className="text-primary">{formatMetricValue(metric, hoveredCell.valN)}</strong>
                    </span>
                    <span className="theme-text-muted font-mono">
                      {previousYear} : {formatMetricValue(metric, hoveredCell.valN1)}
                    </span>
                    {hoveredCell.gapPct !== null ? (
                      <span
                        className="status-pill font-mono"
                        style={{
                          color: isPositiveLevel(hoveredCell.level)
                            ? 'var(--status-positive-fg)'
                            : isNegativeLevel(hoveredCell.level)
                              ? 'var(--status-negative-fg)'
                              : 'var(--text-secondary)',
                          backgroundColor: isPositiveLevel(hoveredCell.level)
                            ? 'var(--status-positive-bg)'
                            : isNegativeLevel(hoveredCell.level)
                              ? 'var(--status-negative-bg)'
                              : 'var(--bg-card)',
                        }}
                      >
                        {hoveredCell.gapPct >= 0 ? '+' : ''}{hoveredCell.gapPct.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="theme-text-muted">Base {previousYear} absente</span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className="theme-text-secondary">
                    Survolez ou cliquez sur un jour pour afficher le détail ({daysWithData} jours consolidés)
                  </span>
                  <div className="flex items-center gap-4 tabular-nums font-mono">
                    <span>
                      <strong style={{ color: 'var(--status-positive)' }}>{stats.better}</strong> meilleurs
                    </span>
                    <span>
                      <strong className="text-primary">{stats.neutral}</strong> neutres
                    </span>
                    <span>
                      <strong style={{ color: 'var(--status-negative)' }}>{stats.worse}</strong> moins bons
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Bandeau synthèse mobile */}
        <div className="md:hidden theme-card-alt px-3 py-2.5 rounded-[8px] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="theme-text-secondary">
            Touchez un jour pour son détail
          </span>
          <div className="flex items-center gap-3 tabular-nums font-mono">
            <span>
              <strong style={{ color: 'var(--status-positive)' }}>{stats.better}</strong>+
            </span>
            <span>
              <strong className="text-primary">{stats.neutral}</strong>=
            </span>
            <span>
              <strong style={{ color: 'var(--status-negative)' }}>{stats.worse}</strong>−
            </span>
          </div>
        </div>
      </div>

      {/* Tiroir en surimpression sur Mobile (< 768px) */}
      {pinnedCell && pinnedCell.hasData && (
        <div
          className="fixed inset-0 z-50 md:hidden flex items-end justify-center p-0 sm:items-center sm:p-4"
          style={{ backgroundColor: 'var(--bg-backdrop)' }}
          onClick={() => setPinnedKey(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Détail de la journée sélectionnée"
        >
          <div
            className="theme-card w-full sm:max-w-md max-h-[85vh] overflow-y-auto p-5 rounded-t-xl sm:rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <DayDetailPanel
              cell={pinnedCell}
              currentYear={currentYear}
              previousYear={previousYear}
              onClose={() => setPinnedKey(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default View6;
