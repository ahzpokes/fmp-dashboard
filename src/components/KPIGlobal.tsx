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
}

const TrendBadge = ({ pct, invertColors = false }: TrendBadgeProps) => {
  // invertColors : true si une hausse est mauvaise (délais), false si hausse bonne (vols)
  const isPositive = invertColors ? pct < 0 : pct >= 0;
  const color = isPositive ? 'var(--status-positive)' : 'var(--status-negative)';
  const bg = isPositive ? 'var(--status-positive-bg)' : 'var(--status-negative-bg)';
  const arrow = pct >= 0 ? 'M5 10l7-7m0 0l7 7m-7-7v18' : 'M19 14l-7 7m0 0l-7-7m7 7V3';

  return (
    <div className="status-pill mt-1.5 w-fit"
      style={{ color, backgroundColor: bg }}>
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={arrow} />
      </svg>
      <span>{pct >= 0 ? '+' : ''}{pct.toFixed(2)}%</span>
      <span className="theme-text-muted font-normal ml-0.5">vs N-1</span>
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

  return (
    <section
      aria-label={`Cumul annuel ${currentYear}`}
      className="rounded-xl p-3 sm:p-4 mb-6"
      style={{ backgroundColor: 'var(--bg-annual-band)' }}
    >
      <div className="text-xs font-medium theme-text-secondary mb-2.5">
        Cumul annuel {currentYear}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
      {/* Statut / Contexte */}
      <div className="theme-card p-4 sm:p-5 rounded-lg flex flex-col justify-between">
        <div>
          <div className="text-xs font-medium theme-text-muted mb-2">Statut des Données</div>
          <div className="text-lg sm:text-2xl font-bold text-accent-amber tabular-nums">
            Au {formatDateFr(lastDate)}
          </div>
          <div className="text-xs theme-text-muted mt-1">Semaine {lastWeek} • Cumul à date</div>
        </div>
        <div className="mt-3">
          <div className="flex justify-between text-xs theme-text-muted tabular-nums mb-1">
            <span>Avancement annuel</span>
            <span>{daysWithData} / {totalDays} j</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-card-alt)' }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${yearPct}%`, backgroundColor: 'var(--accent-amber)' }}
            />
          </div>
        </div>
      </div>

      {/* Vols */}
      <div className="theme-card p-4 sm:p-5 rounded-lg">
        <div className="text-xs font-medium theme-text-muted mb-2">Nombre de Vols</div>
        <div className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-primary">
          {flights.toLocaleString('fr-FR')}
        </div>
        <TrendBadge pct={flightsPct} invertColors={false} />
      </div>

      {/* Délai total */}
      <div className="theme-card p-4 sm:p-5 rounded-lg">
        <div className="text-xs font-medium theme-text-muted mb-2">Délai Total</div>
        <div className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-primary">
          {totalDelay.toLocaleString('fr-FR')}
          <span className="text-xs sm:text-sm font-normal theme-text-muted ml-1">min</span>
        </div>
        <TrendBadge pct={delayPct} invertColors={true} />
      </div>

      {/* Délai moyen */}
      <div className="theme-card p-4 sm:p-5 rounded-lg">
        <div className="text-xs font-medium theme-text-muted mb-2">Délai Moyen / Vol</div>
        <div className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-primary">
          {avgDelay.toFixed(2)}
          <span className="text-xs sm:text-sm font-normal theme-text-muted ml-1">min</span>
        </div>
        <TrendBadge pct={avgDelayPct} invertColors={true} />
      </div>
      </div>
    </section>
  );
};

export default KPIGlobal;
