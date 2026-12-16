import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { getDataIsoYear, type AccData } from '../utils/dataHelpers';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';

type HeatmapMetric = 'avgDelay' | 'totalDelay' | 'flights';
type HeatLevel = 'better-2' | 'better-1' | 'neutral' | 'worse-1' | 'worse-2' | 'empty';

const DAYS_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const DAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const DAYS_LETTER = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const METRIC_OPTIONS: { id: HeatmapMetric; label: string }[] = [
  { id: 'avgDelay', label: 'Délai / vol' },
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

const EmptyCellCross = () => (
  <svg
    viewBox="0 0 10 10"
    fill="none"
    aria-hidden="true"
    style={{ width: '70%', height: '70%', maxWidth: 10, maxHeight: 10 }}
  >
    <path
      d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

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

function getIsoWeeksInYear(year: number): number {
  const dec28 = new Date(Date.UTC(year, 11, 28));
  const dayNum = dec28.getUTCDay() || 7;
  dec28.setUTCDate(dec28.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dec28.getUTCFullYear(), 0, 1));
  return Math.ceil((((dec28.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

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
      {/* En-tête */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b theme-border">
        <div>
          <h4 className="text-base font-semibold text-primary">
            {DAYS_FULL[cell.dayIdx]} {formatDateFr(cell.date)}
          </h4>
          <p className="text-xs theme-text-muted mt-0.5 tabular-nums">
            Semaine {cell.week}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le détail du jour"
          className="control-surface p-2 shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Corps 2 colonnes (métriques + 4 causes) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* 3 métriques clés N vs N-1 */}
        <div className="md:col-span-5 space-y-2">
          {metrics.map(m => {
            const isPositive = m.pct === null ? null : (m.invert ? m.pct <= 0 : m.pct >= 0);
            const pillColor = isPositive === null
              ? 'var(--text-muted)'
              : isPositive
                ? 'var(--status-positive)'
                : 'var(--status-negative)';
            const pillBg = isPositive === null
              ? 'var(--bg-card)'
              : isPositive
                ? 'var(--status-positive-bg)'
                : 'var(--status-negative-bg)';

            return (
              <div
                key={m.label}
                className={inAltSurface ? 'px-3 py-2.5 rounded-lg' : 'theme-card-alt px-3 py-2.5 rounded-lg'}
                style={inAltSurface ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium theme-text-secondary">{m.label}</span>
                  {m.pct !== null && (
                    <span className="status-pill" style={{ color: pillColor, backgroundColor: pillBg }}>
                      {m.pct >= 0 ? '+' : ''}{m.pct.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
                  <span className="text-sm font-bold text-primary">
                    {currentYear} : {m.valN}
                  </span>
                  <span className="text-xs theme-text-muted">
                    {previousYear} : {m.valN1}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Graphique des 4 causes */}
        <div className="md:col-span-7 pt-2 md:pt-0 border-t md:border-t-0 md:border-l theme-border md:pl-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h5 className="text-xs font-semibold text-primary">
              Détail par cause ({currentYear}{hasPrevCauses ? ` vs ${previousYear}` : ''})
            </h5>
            <span className="text-xs theme-text-muted tabular-nums">
              {cell.delayN.toLocaleString('fr-FR')} min
            </span>
          </div>

          {cell.delayN === 0 && (!hasPrevCauses || cell.delayN1 === 0) ? (
            <div
              className={inAltSurface ? 'px-3 py-4 rounded-lg text-xs text-center theme-text-muted' : 'theme-card-alt px-3 py-4 rounded-lg text-xs text-center theme-text-muted'}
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
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--border-color)' }}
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
                      <span className="text-primary font-medium">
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

  const { weekNums, cellMap, stats } = useMemo(() => {
    const weekly = data.weekly || {};
    const hasWeek53 = Boolean(
      weekly['53'] &&
      (weekly['53'].flights || []).some(f => (f || 0) > 0)
    );
    const totalWeeks = hasWeek53 ? 53 : getIsoWeeksInYear(currentYear);
    const wks = Array.from({ length: totalWeeks }, (_, i) => i + 1);

    const map = new Map<string, DayCell>();
    let better = 0;
    let neutral = 0;
    let worse = 0;

    for (const w of wks) {
      const wk = weekly[String(w)];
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

        map.set(key, {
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
        });
      }
    }

    return { weekNums: wks, cellMap: map, stats: { better, neutral, worse } };
  }, [data, currentYear, metric]);

  const hoveredCell = hoveredKey ? cellMap.get(hoveredKey) ?? null : null;
  const pinnedCell = pinnedKey ? cellMap.get(pinnedKey) ?? null : null;

  const isPositiveLevel = (lvl: HeatLevel) => lvl === 'better-1' || lvl === 'better-2';
  const isNegativeLevel = (lvl: HeatLevel) => lvl === 'worse-1' || lvl === 'worse-2';

  const renderCellButton = (cell: DayCell, sizeClass: string) => {
    const isPinned = pinnedKey === cell.key;
    const isEmpty = cell.level === 'empty';
    const showMissingBaselineCross = cell.hasData && isEmpty;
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
        className={`heatmap-cell ${sizeClass} ${isPinned ? 'heatmap-cell-selected' : ''} focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500`}
        style={{
          backgroundColor: LEVEL_BG[cell.level],
          color: showMissingBaselineCross ? 'var(--text-muted)' : undefined,
          boxShadow: isEmpty ? 'inset 0 0 0 1px var(--border-subtle)' : undefined,
          cursor: cell.hasData ? 'pointer' : 'default',
        }}
      >
        {showMissingBaselineCross && <EmptyCellCross />}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="theme-card p-4 sm:p-5 rounded-lg">
        {/* En-tête + sélecteur de métrique */}
        <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-primary">
              Calendrier Journalier : {currentYear} vs {previousYear}
            </h3>
            <p className="text-xs mt-1 theme-text-muted">
              Écart journalier à jour ISO équivalent (cliquez sur un jour pour ouvrir son détail)
            </p>
          </div>
          <div className="segmented-track text-xs" role="group" aria-label="Métrique de la heatmap">
            {METRIC_OPTIONS.map(opt => {
              const isActive = metric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMetric(opt.id)}
                  className={`segmented-btn ${isActive ? 'segmented-btn-active' : ''}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop (>= 768px) : 7 lignes × N semaines */}
        <div className="hidden md:block">
          <div
            className="grid gap-1 mb-1.5 items-center"
            style={{ gridTemplateColumns: `44px repeat(${weekNums.length}, minmax(0, 1fr))` }}
          >
            <span />
            {weekNums.map(w => (
              <span
                key={w}
                className="text-xs text-center theme-text-muted tabular-nums"
              >
                {w === 1 || w % 4 === 0 ? `S${w}` : ''}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {DAYS_SHORT.map((dayLabel, d) => (
              <div
                key={dayLabel}
                className="grid gap-1 items-center"
                style={{ gridTemplateColumns: `44px repeat(${weekNums.length}, minmax(0, 1fr))` }}
              >
                <span className="text-xs font-medium theme-text-secondary">{dayLabel}</span>
                {weekNums.map(w => {
                  const cell = cellMap.get(`${w}-${d}`)!;
                  return renderCellButton(cell, 'w-full aspect-square');
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Mobile (< 768px) : 7 colonnes (L→D) × N semaines */}
        <div className="md:hidden">
          <div
            className="grid gap-1 mb-2 items-center"
            style={{ gridTemplateColumns: '40px repeat(7, minmax(0, 1fr))' }}
          >
            <span />
            {DAYS_LETTER.map((letter, idx) => (
              <span key={idx} className="text-xs font-medium text-center theme-text-secondary">
                {letter}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {weekNums.map(w => (
              <div
                key={w}
                className="grid gap-1 items-center"
                style={{ gridTemplateColumns: '40px repeat(7, minmax(0, 1fr))' }}
              >
                <span className="text-xs theme-text-muted tabular-nums">
                  {w === 1 || w % 4 === 0 ? `S${w}` : ''}
                </span>
                {DAYS_LETTER.map((_, d) => {
                  const cell = cellMap.get(`${w}-${d}`)!;
                  return renderCellButton(cell, 'w-full h-5');
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Légende */}
        <div className="legend-bar mt-3 pt-3 border-t theme-border">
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
            <span className="text-xs theme-text-muted">À venir / sans donnée</span>
          </span>
          <span className="legend-chip">
            <span
              className="w-3.5 h-3.5 rounded-sm inline-flex items-center justify-center"
              style={{
                backgroundColor: LEVEL_BG['empty'],
                color: 'var(--text-muted)',
                boxShadow: 'inset 0 0 0 1px var(--border-subtle)',
              }}
            >
              <EmptyCellCross />
            </span>
            <span className="text-xs theme-text-muted">N-1 absent</span>
          </span>
        </div>

        {/* Zone aperçu / détail extensible sous la heatmap (Desktop / Tablette >= 768px) */}
        <div className="hidden md:block mt-4">
          {pinnedCell && pinnedCell.hasData ? (
            <div className="theme-card-alt p-4 rounded-lg" aria-label="Détail de la journée sélectionnée">
              <DayDetailPanel
                cell={pinnedCell}
                currentYear={currentYear}
                previousYear={previousYear}
                onClose={() => setPinnedKey(null)}
                inAltSurface
              />
            </div>
          ) : (
            <div className="theme-card-alt px-4 py-2.5 rounded-lg min-h-[48px] flex flex-wrap items-center justify-between gap-3 text-xs">
              {hoveredCell && hoveredCell.hasData ? (
                <>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-primary">
                      {DAYS_FULL[hoveredCell.dayIdx]} {formatShortDateFr(hoveredCell.date)}
                    </span>
                    <span className="theme-text-muted tabular-nums">Semaine {hoveredCell.week}</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap tabular-nums">
                    <span className="theme-text-secondary">
                      {currentYear} : <strong className="text-primary">{formatMetricValue(metric, hoveredCell.valN)}</strong>
                    </span>
                    <span className="theme-text-muted">
                      {previousYear} : {formatMetricValue(metric, hoveredCell.valN1)}
                    </span>
                    {hoveredCell.gapPct !== null ? (
                      <span
                        className="status-pill"
                        style={{
                          color: isPositiveLevel(hoveredCell.level)
                            ? 'var(--status-positive)'
                            : isNegativeLevel(hoveredCell.level)
                              ? 'var(--status-negative)'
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
                    Cliquez sur un jour pour afficher vols, délais et causes détaillées
                  </span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span>
                      <strong style={{ color: 'var(--status-positive)' }}>{stats.better}</strong> jours meilleurs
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

        {/* Bandeau synthèse fixe sous la heatmap (Mobile < 768px) */}
        <div className="md:hidden theme-card-alt px-3 py-2.5 rounded-lg mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="theme-text-secondary">
            Touchez un jour pour afficher son détail
          </span>
          <div className="flex items-center gap-3 tabular-nums">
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
