import { useEffect, useMemo, useState } from 'react';
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  computeDailyAnnualKPIs,
  computeMonthlyBreakdown,
  computeQuarterlyBreakdown,
  getDataIsoYear,
  type AccData,
} from '../utils/dataHelpers';
import { useIsMobile } from '../hooks/useIsMobile';

const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '—';
  return Math.round(value).toLocaleString('fr-FR');
};

const formatShortDate = (dateStr: string): string => {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
};

interface MonthlyTooltipProps {
  active?: boolean;
  payload?: any[];
  currentYear: number;
}

const MonthlyTooltip = ({ active, payload, currentYear }: MonthlyTooltipProps) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row || !row.hasData) return null;

  const previousYear = currentYear - 1;
  const gap = row.gapAvgPct as number | null;
  const isBetter = gap !== null && gap <= 0;
  const gapColor = isBetter ? 'var(--status-positive)' : 'var(--status-negative)';

  return (
    <div className="tooltip">
      <div className="tooltip-title">{row.fullName}</div>
      <div className="grid-3-auto">
        <span />
        <span className="text-right font-semibold" style={{ color: 'var(--line-current)' }}>
          {currentYear}
        </span>
        <span className="text-right font-semibold" style={{ color: 'var(--line-previous)' }}>
          {previousYear}
        </span>

        <span className="theme-text-secondary">Délai / vol</span>
        <span className="text-right font-mono tabular-nums font-semibold">
          {row.avgDelayN !== null ? `${row.avgDelayN.toFixed(2)}m` : '—'}
        </span>
        <span className="text-right font-mono tabular-nums theme-text-muted">
          {row.avgDelayN1 !== null ? `${row.avgDelayN1.toFixed(2)}m` : '—'}
        </span>

        <span className="theme-text-secondary">Vols</span>
        <span className="text-right font-mono tabular-nums">{formatNumber(row.flightsN)}</span>
        <span className="text-right font-mono tabular-nums theme-text-muted">
          {formatNumber(row.flightsN1)}
        </span>
      </div>
      {gap !== null && (
        <div className="mt-2 pt-2 border-t theme-border flex items-center justify-between text-xs font-semibold">
          <span className="theme-text-secondary">Écart moyen</span>
          <span className="font-mono tabular-nums" style={{ color: gapColor }}>
            {gap >= 0 ? '+' : ''}{gap.toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
};

interface View2Props {
  data: AccData;
  isActive?: boolean;
}

const View2 = ({ data, isActive }: View2Props) => {
  const isMobile = useIsMobile();
  const currentYear = getDataIsoYear(data);
  const previousYear = currentYear - 1;

  const [hiddenSeries, setHiddenSeries] = useState<Set<'current' | 'previous'>>(new Set());
  const toggleSeries = (key: 'current' | 'previous') => {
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
  }, [isActive]);

  const daily = useMemo(() => computeDailyAnnualKPIs(data), [data]);
  const monthly = useMemo(() => computeMonthlyBreakdown(data, currentYear), [data, currentYear]);
  const quarterly = useMemo(() => computeQuarterlyBreakdown(data, currentYear), [data, currentYear]);

  const chartData = useMemo(
    () =>
      monthly.map(m => ({
        ...m,
        avgN: m.avgDelayN !== null ? Number(m.avgDelayN.toFixed(2)) : null,
        avgN1: m.avgDelayN1 !== null ? Number(m.avgDelayN1.toFixed(2)) : null,
      })),
    [monthly]
  );

  const yMax = useMemo(() => {
    const vals = monthly.flatMap(m => [m.avgDelayN ?? 0, m.avgDelayN1 ?? 0]);
    const rawMax = Math.max(0.5, ...vals);
    return Math.ceil(rawMax * 1.15 * 2) / 2;
  }, [monthly]);

  const { bestMonth, worstMonth } = useMemo(() => {
    const withGap = monthly.filter(m => m.gapAvgPct !== null);
    if (withGap.length === 0) return { bestMonth: null, worstMonth: null };
    let best = withGap[0];
    let worst = withGap[0];
    for (const m of withGap) {
      if ((m.gapAvgPct ?? 0) < (best.gapAvgPct ?? 0)) best = m;
      if ((m.gapAvgPct ?? 0) > (worst.gapAvgPct ?? 0)) worst = m;
    }
    return { bestMonth: best, worstMonth: worst };
  }, [monthly]);

  const netDelayDelta = daily.totalDelay - daily.totalDelayPrev;
  const isNetSaving = netDelayDelta <= 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 sm:gap-6">
      {/* Gauche (7 cols) : Courbe comparative mensuelle */}
      <section className="lg:col-span-7 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
        <header className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              <span className="hidden sm:inline">
                Délai Moyen / Vol : Courbe {currentYear} vs {previousYear}
              </span>
              <span className="sm:hidden">Courbe Mensuelle (min/vol)</span>
            </h2>
            <p className="hidden sm:block text-[13px] mt-0.5 theme-text-secondary">
              Évolution mensuelle (min/vol) de Janvier à Décembre
            </p>
          </div>

          <div className="flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => toggleSeries('current')}
              aria-pressed={!hiddenSeries.has('current')}
              className={`legend-btn focus:outline-none ${
                hiddenSeries.has('current') ? 'legend-btn-hidden' : ''
              }`}
            >
              <span className="w-3.5 h-0.5 rounded-full" style={{ backgroundColor: 'var(--line-current)' }} />
              <span className="font-semibold text-primary">{currentYear}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSeries('previous')}
              aria-pressed={!hiddenSeries.has('previous')}
              className={`legend-btn focus:outline-none ${
                hiddenSeries.has('previous') ? 'legend-btn-hidden' : ''
              }`}
            >
              <span
                className="w-3.5 h-0.5 border-t-2 border-dashed"
                style={{ borderColor: 'var(--line-previous)' }}
              />
              <span className="theme-text-secondary">{previousYear}</span>
            </button>
          </div>
        </header>

        <div style={{ width: '100%', height: isMobile ? 210 : 310 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 10, right: isMobile ? 8 : 14, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="stitchMonthlyArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--line-current)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--line-current)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--text-muted)"
                interval={isMobile ? 1 : 0}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={{ stroke: 'var(--outline-strong)' }}
              />
              <YAxis
                stroke="var(--text-muted)"
                domain={[0, yMax]}
                tickFormatter={(v) => `${Number(v).toFixed(1)}m`}
                width={isMobile ? 38 : 48}
                tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<MonthlyTooltip currentYear={currentYear} />} />

              <Line
                type="monotone"
                dataKey="avgN1"
                hide={hiddenSeries.has('previous')}
                stroke="var(--line-previous)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                connectNulls={false}
                activeDot={{ r: 4, fill: 'var(--line-previous)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey="avgN"
                hide={hiddenSeries.has('current')}
                stroke="var(--line-current)"
                strokeWidth={2.5}
                fill="url(#stitchMonthlyArea)"
                dot={{ r: 2.5, fill: 'var(--line-current)', strokeWidth: 0 }}
                connectNulls={false}
                activeDot={{ r: 4.5, fill: 'var(--line-current)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {(bestMonth || worstMonth) && (
          <footer className="border-t theme-border pt-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
            {bestMonth && (
              <span className="text-primary tabular-nums">
                <span className="hidden sm:inline">Meilleur mois relatif : </span>
                <strong style={{ color: 'var(--status-positive)' }}>
                  <span className="hidden sm:inline">{bestMonth.fullName}</span>
                  <span className="sm:hidden">{bestMonth.label}</span>
                  {' '}({(bestMonth.gapAvgPct ?? 0) >= 0 ? '+' : ''}{(bestMonth.gapAvgPct ?? 0).toFixed(1)}%)
                </strong>
              </span>
            )}
            {worstMonth && (
              <span className="text-primary tabular-nums">
                <span className="hidden sm:inline">Mois le plus tendu : </span>
                <strong style={{ color: 'var(--status-negative)' }}>
                  <span className="hidden sm:inline">{worstMonth.fullName}</span>
                  <span className="sm:hidden">{worstMonth.label}</span>
                  {' '}({(worstMonth.gapAvgPct ?? 0) >= 0 ? '+' : ''}{(worstMonth.gapAvgPct ?? 0).toFixed(1)}%)
                </strong>
              </span>
            )}
          </footer>
        )}
      </section>

      {/* Droite (5 cols) : Bilan Annuel & Trimestriel */}
      <section className="lg:col-span-5 theme-card p-4 sm:p-6 flex flex-col justify-between gap-4">
        <div className="flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-base sm:text-xl font-semibold text-primary">
              <span className="hidden sm:inline">Bilan Annuel &amp; Trimestriel</span>
              <span className="sm:hidden">Bilan Trimestriel</span>
            </h2>
            <span className="font-mono text-xs theme-text-muted tabular-nums">
              Au {formatShortDate(daily.lastDate)}
            </span>
          </header>

          {/* Desktop / Tablette : Tableau 4 colonnes */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b theme-border">
                  <th className="py-2 text-xs font-semibold theme-text-secondary">Indicateur</th>
                  <th className="py-2 text-xs font-semibold theme-text-secondary text-right">{previousYear}</th>
                  <th className="py-2 text-xs font-semibold text-primary text-right">{currentYear}</th>
                  <th className="py-2 text-xs font-semibold theme-text-secondary text-right">Écart</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                <tr>
                  <td className="py-2.5 text-[13px] text-primary">Vols traités</td>
                  <td className="py-2.5 font-mono text-xs theme-text-secondary text-right tabular-nums">
                    {formatNumber(daily.flightsPrev)}
                  </td>
                  <td className="py-2.5 font-mono text-xs text-primary font-medium text-right tabular-nums">
                    {formatNumber(daily.flights)}
                  </td>
                  <td
                    className="py-2.5 font-mono text-xs font-semibold text-right tabular-nums"
                    style={{ color: 'var(--accent-cyan)' }}
                  >
                    {daily.flightsPct >= 0 ? '+' : ''}{daily.flightsPct.toFixed(2)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-[13px] text-primary">Délai total (min)</td>
                  <td className="py-2.5 font-mono text-xs theme-text-secondary text-right tabular-nums">
                    {formatNumber(daily.totalDelayPrev)}
                  </td>
                  <td className="py-2.5 font-mono text-xs text-primary font-medium text-right tabular-nums">
                    {formatNumber(daily.totalDelay)}
                  </td>
                  <td
                    className="py-2.5 font-mono text-xs font-semibold text-right tabular-nums"
                    style={{ color: daily.delayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
                  >
                    {daily.delayPct >= 0 ? '+' : ''}{daily.delayPct.toFixed(2)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-[13px] text-primary">Délai moyen / vol</td>
                  <td className="py-2.5 font-mono text-xs theme-text-secondary text-right tabular-nums">
                    {daily.avgDelayPrev.toFixed(2)} min
                  </td>
                  <td className="py-2.5 font-mono text-xs text-primary font-medium text-right tabular-nums">
                    {daily.avgDelay.toFixed(2)} min
                  </td>
                  <td
                    className="py-2.5 font-mono text-xs font-semibold text-right tabular-nums"
                    style={{ color: daily.avgDelayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
                  >
                    {daily.avgDelayPct >= 0 ? '+' : ''}{daily.avgDelayPct.toFixed(2)}%
                  </td>
                </tr>

                {quarterly.map(q => {
                  const gap = q.gapAvgPct;
                  const gapColor =
                    gap === null
                      ? 'var(--text-muted)'
                      : gap <= 0
                        ? 'var(--status-positive)'
                        : 'var(--status-negative)';

                  return (
                    <tr key={q.id}>
                      <td className="py-2.5 text-[13px] text-primary">
                        {q.id}{' '}
                        <span className="font-mono text-xs theme-text-muted">({q.rangeLabel})</span>
                      </td>
                      <td className="py-2.5 font-mono text-xs theme-text-secondary text-right tabular-nums">
                        {q.avgDelayN1 !== null ? `${q.avgDelayN1.toFixed(2)} min` : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-primary font-medium text-right tabular-nums">
                        {q.avgDelayN !== null ? `${q.avgDelayN.toFixed(2)} min` : '—'}
                      </td>
                      <td
                        className="py-2.5 font-mono text-xs font-semibold text-right tabular-nums"
                        style={{ color: gapColor }}
                      >
                        {gap !== null ? `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile (< sm) : liste compacte T1..T4 fidèle à ComparaisonMobile.html */}
          <div className="sm:hidden flex flex-col gap-1.5">
            {quarterly.map(q => {
              const gap = q.gapAvgPct;
              const gapColor =
                gap === null
                  ? 'var(--text-muted)'
                  : gap <= 0
                    ? 'var(--status-positive)'
                    : 'var(--status-negative)';

              return (
                <div
                  key={q.id}
                  className="p-2.5 rounded-[8px] flex items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--bg-card-alt)' }}
                >
                  <span className="text-xs text-primary tabular-nums">
                    <strong>{q.id}</strong> ({q.rangeLabel}) ·{' '}
                    {q.avgDelayN !== null ? q.avgDelayN.toFixed(2) : '—'} vs{' '}
                    {q.avgDelayN1 !== null ? q.avgDelayN1.toFixed(2) : '—'}
                  </span>
                  <span
                    className="font-mono text-xs font-semibold tabular-nums shrink-0"
                    style={{ color: gapColor }}
                  >
                    {gap !== null ? `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Encart net économie / surplus de retard */}
        <div
          className="p-3 rounded-[8px] flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-card-alt)' }}
        >
          <span className="text-xs sm:text-[13px] font-medium text-primary">
            {isNetSaving
              ? `Économie nette de retard vs ${previousYear}`
              : `Surplus net de retard vs ${previousYear}`}
          </span>
          <span
            className="px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0"
            style={{
              backgroundColor: isNetSaving ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)',
              color: isNetSaving ? 'var(--status-positive-fg)' : 'var(--status-negative-fg)',
            }}
          >
            {netDelayDelta >= 0 ? '+' : ''}{formatNumber(netDelayDelta)} min
          </span>
        </div>
      </section>
    </div>
  );
};

export default View2;
