import { useMemo } from 'react';
import {
  computeDailyAnnualKPIs,
  getAnnualSeries,
  getDataIsoYear,
  getLastCompleteWeek,
  type AccData,
} from '../utils/dataHelpers';

interface StatusBannerProps {
  activeTab: string;
  accData: AccData;
  selectedAcc: string;
}

const formatNumber = (value: number): string => Math.round(value).toLocaleString('fr-FR');

const StatusBanner = ({ activeTab, accData, selectedAcc }: StatusBannerProps) => {
  const currentYear = getDataIsoYear(accData);
  const previousYear = currentYear - 1;

  const summary = useMemo(() => {
    const daily = computeDailyAnnualKPIs(accData);
    const lastCompleteWeek = getLastCompleteWeek(accData);
    const { weeks, flights, flightsPrev, delaysPerFlight, delaysPerFlightPrev } =
      getAnnualSeries(accData);

    let goodWeeks = 0;
    let totalWeeks = 0;
    let worstWeek: { week: number; gapPct: number } | null = null;

    for (let i = 0; i < weeks.length; i++) {
      const w = weeks[i];
      if (w > lastCompleteWeek) break;
      if ((flights[i] || 0) <= 0 || (flightsPrev[i] || 0) <= 0) continue;
      const dN = delaysPerFlight[i];
      const dN1 = delaysPerFlightPrev[i];
      if (!dN1 || dN1 <= 0) continue;
      const gapPct = ((dN - dN1) / dN1) * 100;
      totalWeeks++;
      if (gapPct <= 0) goodWeeks++;
      if (!worstWeek || gapPct > worstWeek.gapPct) {
        worstWeek = { week: w, gapPct };
      }
    }

    const goodPct = totalWeeks > 0 ? Math.round((goodWeeks / totalWeeks) * 100) : 0;

    const totalDelayCauses =
      daily.causes.capacity +
      daily.causes.weather +
      daily.causes.other +
      daily.causes.disruption;
    const denom = totalDelayCauses || 1;
    const rankedCauses = [
      { label: 'Capacity / Staffing', shortLabel: 'Capacity', value: daily.causes.capacity },
      { label: 'Weather', shortLabel: 'Weather', value: daily.causes.weather },
      { label: 'Other', shortLabel: 'Other', value: daily.causes.other },
      { label: 'Disruption', shortLabel: 'Disruption', value: daily.causes.disruption },
    ]
      .map((c) => ({ ...c, pct: (c.value / denom) * 100 }))
      .sort((a, b) => b.value - a.value);

    const top1 = rankedCauses[0];
    const top2 = rankedCauses[1];
    const lowest = rankedCauses[rankedCauses.length - 1];
    const top12Pct = top1.pct + top2.pct;
    const delayDelta = daily.totalDelay - daily.totalDelayPrev;
    const flightsDelta = daily.flights - daily.flightsPrev;

    return {
      daily,
      lastCompleteWeek,
      goodPct,
      worstWeek,
      top1,
      top2,
      lowest,
      top12Pct,
      delayDelta,
      flightsDelta,
    };
  }, [accData]);

  const { daily, lastCompleteWeek, goodPct, worstWeek, top1, top2, lowest, top12Pct, delayDelta, flightsDelta } =
    summary;

  const isDelayBetter = daily.avgDelayPct <= 0;
  const hasTensionPeak = worstWeek !== null && worstWeek.gapPct > 25;

  // Configuration contextuelle par onglet actif
  let icon = 'monitoring';
  let iconBg = 'var(--status-positive-bg)';
  let iconFg = 'var(--status-positive-fg)';
  let desktopTitle = `Synthèse opérationnelle — ${selectedAcc} · Cumul annuel ${currentYear}`;
  let mobileTitle = `${selectedAcc} · ${currentYear}`;
  let description = `Tendance annuelle ${isDelayBetter ? 'favorable' : 'en hausse'} (${daily.avgDelayPct >= 0 ? '+' : ''}${daily.avgDelayPct.toFixed(2)}% de délai moyen/vol) · cause dominante : ${top1.label} (${top1.pct.toFixed(0)}%).`;
  let primaryBadge: { text: string; mobileText: string; icon?: string; bg: string; fg: string } | null =
    worstWeek && worstWeek.gapPct > 0
      ? {
          text: `Pic de tension S${worstWeek.week} : +${worstWeek.gapPct.toFixed(1)}%`,
          mobileText: `S${worstWeek.week} +${worstWeek.gapPct.toFixed(1)}%`,
          icon: 'warning',
          bg: 'var(--status-negative-bg)',
          fg: 'var(--status-negative-fg)',
        }
      : null;
  let rightBadge: { text: string; icon: string; bg: string; fg: string } | null = {
    text: `${goodPct}% de semaines meilleures que ${previousYear}`,
    icon: 'check_circle',
    bg: 'var(--status-positive-bg)',
    fg: 'var(--status-positive-fg)',
  };

  if (activeTab === 'view1' && hasTensionPeak) {
    icon = 'priority_high';
    iconBg = 'var(--status-negative-bg)';
    iconFg = 'var(--status-negative-fg)';
  } else if (activeTab === 'view2') {
    icon = 'bar_chart';
    if (delayDelta > 0) {
      iconBg = 'var(--status-negative-bg)';
      iconFg = 'var(--status-negative-fg)';
    }
    desktopTitle = `Comparaison ${currentYear} vs ${previousYear} — ${selectedAcc}`;
    mobileTitle = `Comparaison ${currentYear} vs ${previousYear}`;
    const delayWord = delayDelta <= 0 ? 'Gain cumulé' : 'Surplus cumulé';
    const delaySign = delayDelta >= 0 ? '+' : '';
    const flightsSign = flightsDelta >= 0 ? '+' : '';
    description = `${delayWord} de ${delaySign}${formatNumber(delayDelta)} min de retard par rapport à ${previousYear} (${flightsSign}${formatNumber(flightsDelta)} vols à date).`;
  } else if (activeTab === 'view3') {
    icon = 'pie_chart';
    iconBg = 'var(--badge-info-bg)';
    iconFg = 'var(--badge-info-fg)';
    desktopTitle = `Analyse des Causes de Retard — ${selectedAcc} ${currentYear}`;
    mobileTitle = `Analyse des Causes · ${currentYear}`;
    description = `Sur ${formatNumber(daily.totalDelay)} minutes de retard en ${currentYear}, ${top1.shortLabel} et ${top2.shortLabel} représentent ${top12Pct.toFixed(0)}% du volume total.`;
    primaryBadge = {
      text: `${top1.label} : ${top1.pct.toFixed(0)}%`,
      mobileText: `${top1.shortLabel} ${top1.pct.toFixed(0)}%`,
      bg: 'var(--badge-info-bg)',
      fg: 'var(--badge-info-fg)',
    };
    rightBadge =
      daily.totalDelay > 0
        ? {
            text: `${lowest.shortLabel} : ${lowest.pct.toFixed(0)}%`,
            icon: 'trending_down',
            bg: 'var(--status-positive-bg)',
            fg: 'var(--status-positive-fg)',
          }
        : null;
  } else if (activeTab === 'view4') {
    icon = 'date_range';
    iconBg = 'var(--accent-amber-soft)';
    iconFg = 'var(--accent-amber-fg)';
    desktopTitle = `Focus Hebdomadaire — ${selectedAcc} ${currentYear}`;
    mobileTitle = `Focus Hebdo · ${selectedAcc}`;
    description = `Analyse détaillée par journée et par cause (semaine complète la plus récente : S${lastCompleteWeek}).`;
    primaryBadge = null;
    rightBadge = null;
  } else if (activeTab === 'view6') {
    icon = 'calendar_month';
    iconBg = 'var(--status-positive-bg)';
    iconFg = 'var(--status-positive-fg)';
    desktopTitle = `Calendrier Annuel des Performances — ${selectedAcc} ${currentYear}`;
    mobileTitle = `Calendrier · ${selectedAcc}`;
    description = `Visualisation journalière sur l’année complète (${daily.daysWithData} jours mesurés à date, écart à jour ISO équivalent).`;
    primaryBadge = null;
    rightBadge = null;
  } else if (activeTab === 'view5') {
    icon = 'leaderboard';
    iconBg = 'var(--status-positive-bg)';
    iconFg = 'var(--status-positive-fg)';
    desktopTitle = `Vue Consolidée DSNA — Comparatif des 5 ACC Français (${currentYear})`;
    mobileTitle = `DSNA · 5 ACC (${currentYear})`;
    description = `Positionnement de ${selectedAcc} (${daily.avgDelay.toFixed(2)} min/vol, ${daily.avgDelayPct >= 0 ? '+' : ''}${daily.avgDelayPct.toFixed(2)}% vs ${previousYear}) au sein du réseau DSNA.`;
    primaryBadge = null;
    rightBadge = null;
  }

  return (
    <section
      aria-label="Statut opérationnel immédiat"
      className="theme-card px-4 py-3 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
        <div
          className="hidden sm:flex w-10 h-10 rounded-[8px] items-center justify-center shrink-0"
          style={{ backgroundColor: iconBg, color: iconFg }}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {icon}
          </span>
        </div>

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
            <h1 className="font-headline text-[15px] sm:text-base font-semibold text-primary">
              <span className="hidden sm:inline">{desktopTitle}</span>
              <span className="sm:hidden">{mobileTitle}</span>
            </h1>

            {primaryBadge && (
              <span
                role="status"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums shrink-0"
                style={{ backgroundColor: primaryBadge.bg, color: primaryBadge.fg }}
              >
                {primaryBadge.icon && (
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {primaryBadge.icon}
                  </span>
                )}
                <span className="hidden sm:inline">{primaryBadge.text}</span>
                <span className="sm:hidden">{primaryBadge.mobileText}</span>
              </span>
            )}
          </div>

          <p className="text-xs sm:text-[13px] theme-text-secondary leading-snug">
            {description}
          </p>
        </div>
      </div>

      {rightBadge && (
        <div className="hidden lg:flex items-center shrink-0">
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tabular-nums"
            style={{ backgroundColor: rightBadge.bg, color: rightBadge.fg }}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              {rightBadge.icon}
            </span>
            <span>{rightBadge.text}</span>
          </span>
        </div>
      )}
    </section>
  );
};

export default StatusBanner;
