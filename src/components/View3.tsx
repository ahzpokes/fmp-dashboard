import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  computeDailyAnnualKPIs,
  computeMonthlyBreakdown,
  getAnnualSeries,
  getDataIsoYear,
  getLastCompleteWeek,
  getLastWeekWithData,
  type AccData,
} from '../utils/dataHelpers';
import { CAUSE_COLORS } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0';
  return Math.round(value).toLocaleString('fr-FR');
};

const formatCompact = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return value.toString();
};

interface CauseConfig {
  id: 'capacity' | 'weather' | 'other' | 'disruption';
  dataKey: 'Capacity/Staffing' | 'Weather' | 'Other' | 'Disruption';
  cardTitle: string;
  shortLabel: string;
  regCode: string;
  regLabel: string;
  regSubtitle: string;
  defaultRole: string;
  color: string;
  pillBg: string;
  pillFg: string;
}

const CAUSE_DEFS: CauseConfig[] = [
  {
    id: 'capacity',
    dataKey: 'Capacity/Staffing',
    cardTitle: 'Capacity / Staffing',
    shortLabel: 'Capacity',
    regCode: 'C / S — ATC Capacity & Staffing',
    regLabel: 'Capacity / Staffing',
    regSubtitle: 'Capacité et effectifs ATC',
    defaultRole: 'Contraintes ATC',
    color: CAUSE_COLORS.capacity,
    pillBg: 'var(--badge-info-bg)',
    pillFg: 'var(--badge-info-fg)',
  },
  {
    id: 'weather',
    dataKey: 'Weather',
    cardTitle: 'Weather (Météo)',
    shortLabel: 'Weather',
    regCode: 'W — Weather',
    regLabel: 'Weather',
    regSubtitle: 'Conditions météorologiques',
    defaultRole: 'Météorologie',
    color: CAUSE_COLORS.weather,
    pillBg: 'var(--status-positive-bg)',
    pillFg: 'var(--status-positive-fg)',
  },
  {
    id: 'other',
    dataKey: 'Other',
    cardTitle: 'Other',
    shortLabel: 'Other',
    regCode: 'O — Other',
    regLabel: 'Other',
    regSubtitle: 'Activités militaires, événements & ATM',
    defaultRole: 'Événements / ATM',
    color: CAUSE_COLORS.other,
    pillBg: 'var(--accent-amber-soft)',
    pillFg: 'var(--accent-amber-fg)',
  },
  {
    id: 'disruption',
    dataKey: 'Disruption',
    cardTitle: 'Disruption',
    shortLabel: 'Disruption',
    regCode: 'I / T — Disruption',
    regLabel: 'Disruption',
    regSubtitle: 'Aléas techniques et opérationnels',
    defaultRole: 'Pannes / Perturbations',
    color: CAUSE_COLORS.disruption,
    pillBg: 'var(--status-negative-bg)',
    pillFg: 'var(--status-negative-fg)',
  },
];

interface MonthlyCausesTooltipProps {
  active?: boolean;
  payload?: any[];
  currentYear: number;
}

const MonthlyCausesTooltip = ({ active, payload, currentYear }: MonthlyCausesTooltipProps) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row || !row.hasData) return null;

  const items = [
    { label: 'Capacity / Staffing', val: row['Capacity/Staffing'] ?? 0, color: CAUSE_COLORS.capacity },
    { label: 'Weather', val: row['Weather'] ?? 0, color: CAUSE_COLORS.weather },
    { label: 'Other', val: row['Other'] ?? 0, color: CAUSE_COLORS.other },
    { label: 'Disruption', val: row['Disruption'] ?? 0, color: CAUSE_COLORS.disruption },
  ];
  const total = items.reduce((s, it) => s + it.val, 0);

  return (
    <div className="tooltip">
      <div className="grid-2-auto tooltip-title">
        <span>{row.fullName}</span>
        <span className="text-right font-mono" style={{ color: 'var(--brand-primary)' }}>
          {currentYear}
        </span>
      </div>
      <div className="grid-2-auto" style={{ gap: '4px 12px' }}>
        {items.map(it => (
          <div key={it.label} className="contents">
            <span className="flex items-center gap-1.5 font-medium" style={{ color: it.color }}>
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: it.color }} />
              {it.label}
            </span>
            <span className="text-right font-mono tabular-nums">{formatNumber(it.val)} min</span>
          </div>
        ))}
        <div className="divider-y" style={{ gridColumn: 'span 2' }} />
        <span className="font-semibold">Total délai</span>
        <span className="text-right font-mono font-bold tabular-nums">{formatNumber(total)} min</span>
      </div>
    </div>
  );
};

interface View3Props {
  data: AccData;
  isActive?: boolean;
}

const View3 = ({ data, isActive }: View3Props) => {
  const isMobile = useIsMobile();
  const currentYear = getDataIsoYear(data);
  const [granularity, setGranularity] = useState<'monthly' | 'weekly'>('monthly');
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
  }, [isActive, granularity]);

  const daily = useMemo(() => computeDailyAnnualKPIs(data), [data]);
  const monthly = useMemo(() => computeMonthlyBreakdown(data, currentYear), [data, currentYear]);
  const lastCompleteWeek = getLastCompleteWeek(data);
  const lastWeekWithData = getLastWeekWithData(data);
  const annualSeries = useMemo(() => getAnnualSeries(data), [data]);

  const monthlyChartData = useMemo(
    () =>
      monthly.map(m => ({
        label: m.label,
        fullName: m.fullName,
        hasData: m.hasData,
        'Capacity/Staffing': m.cap,
        Weather: m.wea,
        Other: m.oth,
        Disruption: m.dis,
        total: m.cap + m.wea + m.oth + m.dis,
      })),
    [monthly]
  );

  const weeklyChartData = useMemo(() => {
    const { weeks, flights, delaysByCause } = annualSeries;
    return weeks
      .filter(w => w <= lastWeekWithData)
      .map((w, idx) => {
        const cap = Math.round(delaysByCause.capacityStaffing[idx] || 0);
        const wea = Math.round(delaysByCause.weather[idx] || 0);
        const oth = Math.round(delaysByCause.other[idx] || 0);
        const dis = Math.round(delaysByCause.disruption[idx] || 0);
        return {
          label: `S${w}`,
          fullName: `Semaine ${w}`,
          hasData: (flights[idx] || 0) > 0,
          'Capacity/Staffing': cap,
          Weather: wea,
          Other: oth,
          Disruption: dis,
          total: cap + wea + oth + dis,
        };
      });
  }, [annualSeries, lastWeekWithData]);

  const chartData = granularity === 'monthly' ? monthlyChartData : weeklyChartData;

  // Statistiques des 4 causes (cartes KPI + motif principal + mois de pic par cause)
  const causeStats = useMemo(() => {
    const totalAll =
      daily.causes.capacity +
      daily.causes.weather +
      daily.causes.other +
      daily.causes.disruption;
    const denom = totalAll || 1;

    const getVal = (id: CauseConfig['id']) => daily.causes[id];
    const getPrevVal = (id: CauseConfig['id']) =>
      daily.causesPrev ? daily.causesPrev[id] : null;

    const getPeakMonth = (id: CauseConfig['id']) => {
      const key = id === 'capacity' ? 'cap' : id === 'weather' ? 'wea' : id === 'other' ? 'oth' : 'dis';
      let peak: { fullName: string; val: number } | null = null;
      for (const m of monthly) {
        if (!m.hasData) continue;
        const val = m[key];
        if (!peak || val > peak.val) {
          peak = { fullName: m.fullName, val };
        }
      }
      return peak && peak.val > 0 ? peak : null;
    };

    const items = CAUSE_DEFS.map(def => {
      const value = getVal(def.id);
      const prevValue = getPrevVal(def.id);
      const pct = (value / denom) * 100;
      const pctVsPrev =
        prevValue !== null && prevValue > 0
          ? ((value - prevValue) / prevValue) * 100
          : null;
      const peakMonth = getPeakMonth(def.id);

      return {
        ...def,
        value,
        prevValue,
        pct,
        pctVsPrev,
        peakMonth,
      };
    });

    const maxId = items.reduce((best, cur) => (cur.value > best.value ? cur : best), items[0]).id;
    const sorted = [...items].sort((a, b) => b.value - a.value);

    return { totalAll, items, sorted, dominantId: maxId };
  }, [daily, monthly]);

  const peakPeriod = useMemo(() => {
    const valid = chartData.filter(item => item.hasData);
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) => (cur.total > best.total ? cur : best), valid[0]);
  }, [chartData]);

  const lastWeekCapacityShare = useMemo(() => {
    const idx = lastCompleteWeek - 1;
    if (idx < 0) return null;
    const cap = annualSeries.delaysByCause.capacityStaffing[idx] || 0;
    const tot = annualSeries.totalDelays[idx] || 0;
    if (tot <= 0) return null;
    return (cap / tot) * 100;
  }, [annualSeries, lastCompleteWeek]);

  // Détermine quelle barre visible est tout en haut de la pile pour arrondir ses coins supérieurs
  const activeBars = CAUSE_DEFS.filter(d => !hiddenSeries.has(d.dataKey));
  const topBarKey = activeBars[activeBars.length - 1]?.dataKey;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {/* Bande supérieure des 4 KPI Causes */}
      <section
        aria-label={`Répartition annuelle des causes ${currentYear}`}
        className="rounded-[12px] p-3 sm:p-4 border theme-border"
        style={{ backgroundColor: 'var(--bg-annual-band)' }}
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 items-stretch gap-3 sm:gap-4">
          {causeStats.items.map(c => {
            const isDominant = c.id === causeStats.dominantId && c.value > 0;
            const hasPrevPct = c.pctVsPrev !== null;
            const isImproved = hasPrevPct && (c.pctVsPrev as number) <= 0;

            const badgeBg = hasPrevPct
              ? isImproved
                ? 'var(--status-positive-bg)'
                : 'var(--status-negative-bg)'
              : c.pillBg;
            const badgeFg = hasPrevPct
              ? isImproved
                ? 'var(--status-positive-fg)'
                : 'var(--status-negative-fg)'
              : c.pillFg;

            const badgeText = hasPrevPct
              ? `${(c.pctVsPrev as number) >= 0 ? '+' : ''}${(c.pctVsPrev as number).toFixed(1)}% vs N-1`
              : isDominant
                ? 'Cause dominante'
                : c.defaultRole;

            return (
              <article
                key={c.id}
                className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2.5"
              >
                <header className="flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary truncate">
                    <span className="hidden sm:inline">{c.cardTitle}</span>
                    <span className="sm:hidden">{c.shortLabel}</span>
                  </h2>
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                    aria-hidden="true"
                  />
                </header>

                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums text-primary">
                    {c.pct.toFixed(0)}%
                  </span>
                  <span className="font-mono text-xs theme-text-muted tabular-nums">
                    {formatNumber(c.value)} min
                  </span>
                </div>

                <footer>
                  <span
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums"
                    style={{ backgroundColor: badgeBg, color: badgeFg }}
                  >
                    {badgeText}
                  </span>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {/* Grille principale 7 / 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 sm:gap-6">
        {/* Gauche (7 cols) : Contribution mensuelle / hebdomadaire empilée */}
        <section className="lg:col-span-7 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
          <header className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
                  Contribution {granularity === 'monthly' ? 'Mensuelle' : 'Hebdomadaire'} par Cause ({currentYear})
                </h2>
                <p className="text-xs sm:text-[13px] mt-0.5 theme-text-secondary">
                  Minutes de retard {granularity === 'monthly' ? 'mensuelles' : 'hebdomadaires'} réparties par typologie
                </p>
              </div>

              <div className="segmented-track text-xs shrink-0" role="group" aria-label="Granularité du graphique">
                <button
                  type="button"
                  onClick={() => setGranularity('monthly')}
                  aria-pressed={granularity === 'monthly'}
                  className={`segmented-btn ${granularity === 'monthly' ? 'segmented-btn-active' : ''}`}
                >
                  Mensuel
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity('weekly')}
                  aria-pressed={granularity === 'weekly'}
                  className={`segmented-btn ${granularity === 'weekly' ? 'segmented-btn-active' : ''}`}
                >
                  Hebdo
                </button>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-1 text-xs">
              {CAUSE_DEFS.map(def => {
                const isHidden = hiddenSeries.has(def.dataKey);
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => toggleSeries(def.dataKey)}
                    aria-pressed={!isHidden}
                    className={`legend-btn focus:outline-none ${isHidden ? 'legend-btn-hidden' : ''}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: def.color }} />
                    <span className="font-medium text-primary">{def.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </header>

          <div style={{ width: '100%', height: isMobile ? 230 : 300 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 10, right: isMobile ? 6 : 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="var(--text-muted)"
                  interval={
                    granularity === 'monthly'
                      ? isMobile ? 1 : 0
                      : Math.max(0, Math.floor(chartData.length / (isMobile ? 7 : 10)) - 1)
                  }
                  tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--outline-strong)' }}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  tickFormatter={formatCompact}
                  width={isMobile ? 40 : 48}
                  tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<MonthlyCausesTooltip currentYear={currentYear} />} cursor={{ fill: 'var(--bg-hover)' }} />
                {CAUSE_DEFS.map(def => (
                  <Bar
                    key={def.id}
                    dataKey={def.dataKey}
                    stackId="causes"
                    hide={hiddenSeries.has(def.dataKey)}
                    fill={def.color}
                    stroke="var(--bg-card)"
                    strokeWidth={1}
                    maxBarSize={32}
                    radius={def.dataKey === topBarKey ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <footer className="border-t theme-border pt-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
            {peakPeriod ? (
              <span className="text-primary tabular-nums">
                Pic {granularity === 'monthly' ? 'mensuel' : 'hebdo'} :{' '}
                <strong style={{ color: CAUSE_COLORS.capacity }}>
                  {peakPeriod.fullName} ({formatNumber(peakPeriod.total)} min)
                </strong>
              </span>
            ) : (
              <span />
            )}
            {lastWeekCapacityShare !== null && (
              <span className="text-primary tabular-nums">
                Part S{lastCompleteWeek} Capacity :{' '}
                <strong style={{ color: 'var(--status-negative)' }}>
                  {lastWeekCapacityShare.toFixed(0)}%
                </strong>
              </span>
            )}
          </footer>
        </section>

        {/* Droite (5 cols) : 4 groupes officiels de motifs de régulation (sans sous-partition C vs S) */}
        <section className="lg:col-span-5 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
                <span className="hidden sm:inline">Principaux Motifs de Régulation</span>
                <span className="sm:hidden">Motifs de Régulation</span>
              </h2>
              <span className="font-mono text-xs theme-text-muted tabular-nums">
                4 groupes
              </span>
            </header>

            <ul className="flex flex-col gap-2.5">
              {causeStats.sorted.map(c => (
                <li
                  key={c.id}
                  className="p-3 rounded-[8px] flex flex-col gap-2"
                  style={{ backgroundColor: 'var(--bg-card-alt)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="text-[13px] font-semibold text-primary truncate">
                          {c.regCode}
                        </span>
                      </div>
                      <span className="text-xs theme-text-secondary mt-0.5">
                        {c.regSubtitle}
                        {c.peakMonth ? ` · Pic en ${c.peakMonth.fullName}` : ''}
                      </span>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-mono text-xs font-semibold" style={{ color: c.color }}>
                        {formatNumber(c.value)} min
                      </div>
                      <div className="font-mono text-[11px] theme-text-muted">
                        {c.pct.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div
                    className="w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-container-high)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, c.pct)}%`, backgroundColor: c.color }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <footer className="border-t theme-border pt-3 flex items-center justify-between text-xs theme-text-secondary tabular-nums">
            <span>Total cumulé analysé ({currentYear})</span>
            <span className="font-mono font-semibold text-primary">
              {formatNumber(causeStats.totalAll)} min
            </span>
          </footer>
        </section>
      </div>
    </div>
  );
};

export default View3;
