import { computeDailyAnnualKPIs, getDataIsoYear, type AccData } from '../utils/dataHelpers';

const formatDateFr = (dateStr: string): string => {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const getCalendarDaysInYear = (year: number): number => {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return isLeap ? 366 : 365;
};

interface TrendBadgeProps {
  pct: number;
  invertColors?: boolean;
  neutralPositiveAsInfo?: boolean;
}

const TrendBadge = ({ pct, invertColors = false, neutralPositiveAsInfo = false }: TrendBadgeProps) => {
  const isPositive = invertColors ? pct < 0 : pct >= 0;
  const useInfo = neutralPositiveAsInfo && pct >= 0;

  const color = useInfo
    ? 'var(--badge-info-fg)'
    : isPositive
      ? 'var(--status-positive-fg)'
      : 'var(--status-negative-fg)';
  const bg = useInfo
    ? 'var(--badge-info-bg)'
    : isPositive
      ? 'var(--status-positive-bg)'
      : 'var(--status-negative-bg)';
  const icon = pct >= 0 ? 'trending_up' : 'trending_down';

  return (
    <div
      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums w-fit"
      style={{ color, backgroundColor: bg }}
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
        {icon}
      </span>
      <span>
        {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
        <span className="hidden sm:inline"> vs N-1</span>
      </span>
    </div>
  );
};

interface KPIGlobalProps {
  data: AccData;
}

const KPIGlobal = ({ data }: KPIGlobalProps) => {
  const currentYear = getDataIsoYear(data);
  const {
    flights, totalDelay,
    avgDelay, flightsPct, delayPct, avgDelayPct,
    daysWithData, lastDate, lastWeek,
  } = computeDailyAnnualKPIs(data);

  const totalDays = Math.max(getCalendarDaysInYear(currentYear), daysWithData);
  const yearPct = Math.min(100, Math.round((daysWithData / totalDays) * 100));
  const avgDelayColor = avgDelayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)';

  return (
    <section
      aria-label={`Indicateurs annuels ${currentYear}`}
      className="rounded-[12px] p-3 sm:p-4 border theme-border"
      style={{ backgroundColor: 'var(--bg-annual-band)' }}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 items-stretch gap-3 sm:gap-4">
        {/* Statut des Données */}
        <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Statut des Données
            </h2>
            <span
              className="material-symbols-outlined text-[18px] shrink-0"
              style={{ color: 'var(--accent-amber)' }}
              aria-hidden="true"
            >
              event_available
            </span>
          </header>

          <div>
            <div
              className="font-headline text-base sm:text-xl font-bold tabular-nums"
              style={{ color: 'var(--accent-amber)' }}
            >
              Au {formatDateFr(lastDate)}
            </div>
            <div className="text-xs theme-text-muted mt-0.5">
              Semaine {lastWeek} • Cumul à date
            </div>
          </div>

          <footer className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] sm:text-xs theme-text-muted tabular-nums">
              <span>Avancement annuel</span>
              <span className="font-mono font-medium text-primary">
                {daysWithData} / {totalDays} j
              </span>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-container-high)' }}
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${yearPct}%`, backgroundColor: 'var(--accent-amber)' }}
              />
            </div>
          </footer>
        </article>

        {/* Nombre de Vols */}
        <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Nombre de Vols
            </h2>
            <span
              className="material-symbols-outlined text-[18px] shrink-0"
              style={{ color: 'var(--accent-cyan)' }}
              aria-hidden="true"
            >
              flight_takeoff
            </span>
          </header>

          <div className="font-headline text-xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums text-primary">
            {flights.toLocaleString('fr-FR')}
          </div>

          <footer>
            <TrendBadge pct={flightsPct} invertColors={false} neutralPositiveAsInfo />
          </footer>
        </article>

        {/* Délai Total */}
        <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Délai Total
            </h2>
            <span
              className="material-symbols-outlined text-[18px] shrink-0"
              style={{ color: delayPct <= 0 ? 'var(--status-positive)' : 'var(--status-negative)' }}
              aria-hidden="true"
            >
              timer
            </span>
          </header>

          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-headline text-xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums text-primary">
              {totalDelay.toLocaleString('fr-FR')}
            </span>
            <span className="text-xs sm:text-sm font-normal theme-text-muted">min</span>
          </div>

          <footer>
            <TrendBadge pct={delayPct} invertColors={true} />
          </footer>
        </article>

        {/* Délai Moyen / Vol */}
        <article className="h-full theme-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-semibold theme-text-secondary">
              Délai Moyen / Vol
            </h2>
            <span
              className="material-symbols-outlined text-[18px] shrink-0"
              style={{ color: avgDelayColor }}
              aria-hidden="true"
            >
              speed
            </span>
          </header>

          <div className="flex items-baseline gap-1.5">
            <span
              className="font-headline text-2xl sm:text-[32px] sm:leading-[38px] font-bold tracking-tight tabular-nums"
              style={{ color: avgDelayColor }}
            >
              {avgDelay.toFixed(2)}
            </span>
            <span className="text-xs sm:text-sm font-normal theme-text-muted">min</span>
          </div>

          <footer>
            <TrendBadge pct={avgDelayPct} invertColors={true} />
          </footer>
        </article>
      </div>
    </section>
  );
};

export default KPIGlobal;
