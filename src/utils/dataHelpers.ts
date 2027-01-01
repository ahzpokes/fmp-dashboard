/**
 * Types pour les données du dashboard
 */
export interface DelayCause {
  capacityStaffing: number[];
  weather: number[];
  other: number[];
  disruption: number[];
  total: number[];
  isEstimated?: boolean;
}

export interface AnnualData {
  weeks: number[];
  flights: number[];
  flightsPreviousYear: number[];
  delays: DelayCause;
  delaysPreviousYear?: DelayCause;
  totalDelaysPreviousYear: number[];
}

export interface WeeklyDayData {
  days: string[];
  dates: string[];
  flights: number[];
  flightsPreviousYear: number[];
  delays: DelayCause;
  /**
   * N-1 : le `total` est réel, les 4 causes sont estimées (isEstimated=true).
   * Utilisé tel quel par la plupart des vues ; View4 mode N-1 n'utilise
   * que `total` pour condenser la comparaison sur le délai global.
   */
  delaysPreviousYear?: DelayCause;
}

export interface WeeklyData {
  [weekNumber: string]: WeeklyDayData;
}

export interface AccData {
  annual: AnnualData;
  weekly: WeeklyData;
}

export interface AnnualSeries {
  weeks: number[];
  flights: number[];
  flightsPrev: number[];
  totalDelays: number[];
  totalDelaysPrev: number[];
  delaysPerFlight: number[];
  delaysPerFlightPrev: number[];
  delaysByCause: DelayCause;
  delaysByCausePrev: DelayCause;
}

export interface WeekData {
  days: string[];
  dates: string[];
  flights: (number | null)[];
  flightsPreviousYear: (number | null)[];
  delays: {
    capacityStaffing: (number | null)[];
    weather: (number | null)[];
    other: (number | null)[];
    disruption: (number | null)[];
    total: (number | null)[];
  };
  delaysPreviousYear?: {
    capacityStaffing: (number | null)[];
    weather: (number | null)[];
    other: (number | null)[];
    disruption: (number | null)[];
    total: (number | null)[];
    isEstimated?: boolean;
  };
  lastDayWithData: number;
}

export interface KPI {
  flights: number;
  flightsPrev: number;
  totalDelay: number;
  totalDelayPrev: number;
  avgDelay: number;
  avgDelayPrev: number;
  flightsPct: number;
  delayPct: number;
  avgDelayPct: number;
}

export interface AnnualKPI extends KPI {
  lastWeekWithData: number;
}

export interface CauseTotals {
  capacity: number;
  weather: number;
  other: number;
  disruption: number;
}

export interface DailyAnnualKPI extends KPI {
  daysWithData: number;
  lastDate: string;
  lastWeek: number;
  causes: CauseTotals;
  causesPrev: CauseTotals | null;
}

export interface MonthlyBreakdownItem {
  monthIdx: number;
  label: string;
  fullName: string;
  hasData: boolean;
  flightsN: number;
  flightsN1: number;
  delayN: number;
  delayN1: number;
  avgDelayN: number | null;
  avgDelayN1: number | null;
  gapAvgPct: number | null;
  cap: number;
  wea: number;
  oth: number;
  dis: number;
}

export interface QuarterlyBreakdownItem {
  id: string;
  rangeLabel: string;
  hasData: boolean;
  flightsN: number;
  flightsN1: number;
  delayN: number;
  delayN1: number;
  avgDelayN: number | null;
  avgDelayN1: number | null;
  gapAvgPct: number | null;
}

/**
 * Retourne l'année ISO 8601 d'une date (année du jeudi de sa semaine ISO).
 * Évite les collisions autour du 1er janvier (ex. 1–3 janv. 2027 = ISO 2026 S53).
 */
export function getIsoYear(dateInput: Date | string = new Date()): number {
  const d = typeof dateInput === 'string'
    ? new Date(dateInput.includes('T') ? dateInput : `${dateInput}T00:00:00`)
    : new Date(dateInput.getTime());
  if (isNaN(d.getTime())) return new Date().getFullYear();
  const dayNum = d.getDay() || 7; // Lundi=1 .. Dimanche=7
  d.setDate(d.getDate() + 4 - dayNum);
  return d.getFullYear();
}

/**
 * Retourne l'année ISO correspondant à J-1 (dernières données publiées).
 */
export function getDefaultDataIsoYear(): number {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return getIsoYear(yesterday);
}

/**
 * Déduit l'année ISO des données d'un ACC à partir de ses dates hebdomadaires.
 */
export function getDataIsoYear(accData?: AccData | null): number {
  if (accData?.weekly) {
    for (const weekKey of Object.keys(accData.weekly)) {
      const firstDate = accData.weekly[weekKey]?.dates?.find(Boolean);
      if (firstDate) return getIsoYear(firstDate);
    }
  }
  return getDefaultDataIsoYear();
}

/**
 * Retourne le nombre de semaines ISO 8601 d'une année (52 ou 53).
 */
export function getIsoWeeksInYear(year: number): number {
  const dec28 = new Date(Date.UTC(year, 11, 28));
  const dayNum = dec28.getUTCDay() || 7;
  dec28.setUTCDate(dec28.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dec28.getUTCFullYear(), 0, 1));
  return Math.ceil((((dec28.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

/**
 * Trouve la dernière semaine avec des données réelles (au moins un vol)
 */
export function getLastWeekWithData(accData: AccData): number {
  if (!accData?.annual?.flights) return 1;
  const flights = accData.annual.flights;
  const lastIdx = flights.reduce((last, f, idx) => (f > 0 ? idx + 1 : last), 0);
  return lastIdx || 1;
}

/**
 * Retourne le numéro de la dernière semaine complète (7 jours de données)
 */
export function getLastCompleteWeek(accData: AccData): number {
  if (!accData?.weekly) return 1;
  let lastComplete = 1;
  for (let w = 1; w <= 53; w++) {
    const weekData = getWeekData(accData, w);
    if (!weekData) continue;
    if (weekData.lastDayWithData === 6) {
      lastComplete = w;
    }
  }
  return lastComplete;
}

/**
 * Calcule les séries annuelles pour un ACC
 * NOTE : Les causes N-1 annuelles sont estimées (voir fetch_data.py).
 */
export function getAnnualSeries(accData: AccData): AnnualSeries {
  const annual = accData.annual || {};
  const weeks = annual.weeks || Array.from({ length: 53 }, (_, i) => i + 1);
  const flights = (annual.flights || []).map(v => Math.round(v || 0));
  const flightsPrev = (annual.flightsPreviousYear || []).map(v => Math.round(v || 0));
  const delays = annual.delays || {};

  const capacityStaffing = (delays.capacityStaffing || []).map(v => Math.round(v || 0));
  const weather = (delays.weather || []).map(v => Math.round(v || 0));
  const other = (delays.other || []).map(v => Math.round(v || 0));
  const disruption = (delays.disruption || []).map(v => Math.round(v || 0));

  const totalDelays = capacityStaffing.map(
    (v, i) => v + (weather[i] || 0) + (other[i] || 0) + (disruption[i] || 0)
  );

  const totalDelaysPrev = (annual.totalDelaysPreviousYear || []).map(v => Math.round(v || 0));

  const prevDelays = annual.delaysPreviousYear;
  let capacityStaffingPrev: number[], weatherPrev: number[], otherPrev: number[], disruptionPrev: number[];
  if (prevDelays && prevDelays.capacityStaffing) {
    capacityStaffingPrev = (prevDelays.capacityStaffing || []).map(v => Math.round(v || 0));
    weatherPrev = (prevDelays.weather || []).map(v => Math.round(v || 0));
    otherPrev = (prevDelays.other || []).map(v => Math.round(v || 0));
    disruptionPrev = (prevDelays.disruption || []).map(v => Math.round(v || 0));
  } else {
    capacityStaffingPrev = totalDelaysPrev.map(t => Math.round(t * 0.70));
    weatherPrev = totalDelaysPrev.map(t => Math.round(t * 0.20));
    otherPrev = totalDelaysPrev.map(t => Math.round(t * 0.10));
    disruptionPrev = totalDelaysPrev.map(() => 0);
  }

  const delaysPerFlight = totalDelays.map((d, i) => (flights[i] ? d / flights[i] : 0));
  const delaysPerFlightPrev = totalDelaysPrev.map((d, i) => (flightsPrev[i] ? d / flightsPrev[i] : 0));

  return {
    weeks,
    flights,
    flightsPrev,
    totalDelays,
    totalDelaysPrev,
    delaysPerFlight,
    delaysPerFlightPrev,
    delaysByCause: { capacityStaffing, weather, other, disruption, total: totalDelays },
    delaysByCausePrev: {
      capacityStaffing: capacityStaffingPrev,
      weather: weatherPrev,
      other: otherPrev,
      disruption: disruptionPrev,
      total: totalDelaysPrev,
    },
  };
}

export function getPieData(data: AccData | WeeklyDayData, year: 'current' | 'previous' = 'current'): Array<{ name: string; value: number }> {
  const causeKeys = ['capacityStaffing', 'weather', 'other', 'disruption'] as const;
  const labels = ['Capacity / Staffing', 'Weather', 'Other', 'Disruption'];
  let delays: Partial<DelayCause>;

  if ('annual' in data) {
    const annual = data.annual;
    if (year === 'current') {
      delays = annual.delays;
    } else {
      const prev = annual.delaysPreviousYear;
      if (prev) {
        delays = prev;
      } else {
        const totalPrev = annual.totalDelaysPreviousYear?.reduce((a: number, b: number) => a + Math.round(b || 0), 0) || 0;
        return [
          { name: labels[0], value: Math.round(totalPrev * 0.70) },
          { name: labels[1], value: Math.round(totalPrev * 0.20) },
          { name: labels[2], value: Math.round(totalPrev * 0.10) },
          { name: labels[3], value: 0 },
        ];
      }
    }
  } else {
    delays = data.delays || {};
  }

  const totals = causeKeys.map(key => {
    const arr = delays[key] || [];
    return Math.round(arr.reduce((a: number, b: number) => a + (b || 0), 0));
  });

  const total = totals.reduce((a: number, b: number) => a + b, 0);
  if (total === 0) return causeKeys.map((_, i) => ({ name: labels[i], value: 0 }));

  return causeKeys.map((_, i) => ({ name: labels[i], value: totals[i] }));
}

/**
 * Retourne les données d'une semaine.
 *
 * @param year  'current'  → semaine N (vols + délais réels, ventilés par cause)
 *              'previous' → même semaine ISO de l'année N-1 :
 *                           vols N-1 réels, causes N-1 estimées
 *                           (total N-1 = réel).
 *
 * La structure retournée est identique dans les deux cas : 4 causes + total.
 * Les vues qui ne veulent PAS afficher les causes estimées N-1 (View4 mode
 * N-1) peuvent simplement lire `delays.total` et ignorer les causes.
 */
export function getWeekData(
  accData: AccData,
  weekNumber: number,
  year: 'current' | 'previous' = 'current'
): WeekData | null {
  if (!accData.weekly || !accData.weekly[weekNumber]) return null;

  const week = accData.weekly[weekNumber];
  const isPrev = year === 'previous';

  const flights = isPrev ? (week.flightsPreviousYear || []) : (week.flights || []);
  const flightsOther = isPrev ? (week.flights || []) : (week.flightsPreviousYear || []);

  const delays: Partial<DelayCause> = isPrev ? (week.delaysPreviousYear || {}) : (week.delays || {});

  const cap = (delays.capacityStaffing || []).map((v: number) => Math.round(v || 0));
  const wea = (delays.weather || []).map((v: number) => Math.round(v || 0));
  const oth = (delays.other || []).map((v: number) => Math.round(v || 0));
  const dis = (delays.disruption || []).map((v: number) => Math.round(v || 0));

  const total = (delays.total && delays.total.length
    ? delays.total
    : cap.map((v: number, i: number) => v + (wea[i] || 0) + (oth[i] || 0) + (dis[i] || 0))
  ).map((v: number) => Math.round(v || 0));

  const lastDayWithData = flights.reduce((last, f, idx) => (f > 0 ? idx : last), -1);

  const cleanArray = (arr: (number | null)[] | undefined) =>
    (arr || []).map((v, i) => (i > lastDayWithData ? null : Math.round(v || 0)));

  return {
    days: week.days,
    dates: week.dates,
    flights: cleanArray(flights),
    flightsPreviousYear: cleanArray(flightsOther),
    delays: {
      capacityStaffing: cleanArray(cap),
      weather: cleanArray(wea),
      other: cleanArray(oth),
      disruption: cleanArray(dis),
      total: cleanArray(total),
    },
    delaysPreviousYear:
      !isPrev && week.delaysPreviousYear
        ? {
            capacityStaffing: cleanArray(week.delaysPreviousYear.capacityStaffing),
            weather: cleanArray(week.delaysPreviousYear.weather),
            other: cleanArray(week.delaysPreviousYear.other),
            disruption: cleanArray(week.delaysPreviousYear.disruption),
            total: cleanArray(week.delaysPreviousYear.total),
            isEstimated: week.delaysPreviousYear.isEstimated,
          }
        : undefined,
    lastDayWithData,
  };
}

function buildKpiResult(
  flights: number,
  flightsPrev: number,
  totalDelay: number,
  totalDelayPrev: number
): KPI {
  const avgDelay = flights > 0 ? totalDelay / flights : 0;
  const avgDelayPrev = flightsPrev > 0 ? totalDelayPrev / flightsPrev : 0;

  return {
    flights,
    flightsPrev,
    totalDelay,
    totalDelayPrev,
    avgDelay,
    avgDelayPrev,
    flightsPct: flightsPrev > 0 ? ((flights - flightsPrev) / flightsPrev) * 100 : 0,
    delayPct: totalDelayPrev > 0 ? ((totalDelay - totalDelayPrev) / totalDelayPrev) * 100 : 0,
    avgDelayPct: avgDelayPrev > 0 ? ((avgDelay - avgDelayPrev) / avgDelayPrev) * 100 : 0,
  };
}

export function computeWeekKPIs(weekData: WeekData, weekPrevData: WeekData | null, maxDays?: number): KPI {
  const sumValid = (arr: (number | null)[]): number => {
    if (!arr || !Array.isArray(arr)) return 0;
    const truncated = maxDays !== undefined ? arr.slice(0, maxDays) : arr;
    return truncated
      .filter((v): v is number => v !== null && v !== undefined && !isNaN(v))
      .reduce((a, b) => a + Math.round(b), 0);
  };

  const flights = sumValid(weekData.flights);
  const flightsPrev = weekPrevData ? sumValid(weekPrevData.flights) : 0;
  const totalDelay = sumValid(weekData.delays.total);
  const totalDelayPrev = weekPrevData ? sumValid(weekPrevData.delays.total) : 0;

  return buildKpiResult(flights, flightsPrev, totalDelay, totalDelayPrev);
}

export function computeAnnualKPIs(accData: AccData, maxWeek?: number): AnnualKPI {
  const annual = accData.annual;
  const flightsArr = annual.flights;
  const flightsPrevArr = annual.flightsPreviousYear;
  const delays = annual.delays;

  const cap = delays.capacityStaffing.map(v => Math.round(v || 0));
  const wea = delays.weather.map(v => Math.round(v || 0));
  const oth = delays.other.map(v => Math.round(v || 0));
  const dis = delays.disruption.map(v => Math.round(v || 0));

  const totalDelaysArr = cap.map((v, i) => v + (wea[i] || 0) + (oth[i] || 0) + (dis[i] || 0));
  const totalDelaysPrevArr = annual.totalDelaysPreviousYear.map(v => Math.round(v || 0));

  let lastWeekWithData: number;
  if (maxWeek !== undefined && maxWeek !== null) {
    lastWeekWithData = maxWeek;
  } else {
    lastWeekWithData = flightsArr.reduce((last, f, idx) => (f > 0 ? idx + 1 : last), 0);
  }

  const flights = flightsArr.slice(0, lastWeekWithData).reduce((a, b) => a + Math.round(b || 0), 0);
  const flightsPrev = flightsPrevArr.slice(0, lastWeekWithData).reduce((a, b) => a + Math.round(b || 0), 0);
  const totalDelay = totalDelaysArr.slice(0, lastWeekWithData).reduce((a, b) => a + Math.round(b || 0), 0);
  const totalDelayPrev = totalDelaysPrevArr.slice(0, lastWeekWithData).reduce((a, b) => a + Math.round(b || 0), 0);

  return {
    ...buildKpiResult(flights, flightsPrev, totalDelay, totalDelayPrev),
    lastWeekWithData,
  };
}

/**
 * Calcule le cumul annuel jour par jour jusqu'à la dernière journée disponible (J-1),
 * ou jusqu'à `maxDate` (YYYY-MM-DD) si précisé, en comparant exactement les mêmes
 * jours ISO entre N et N-1.
 */
export function computeDailyAnnualKPIs(accData: AccData, maxDate?: string): DailyAnnualKPI {
  const weekly = accData.weekly || {};
  const currentYear = getDataIsoYear(accData);
  const weekKeys = Object.keys(weekly).sort((a, b) => Number(a) - Number(b));

  let flights = 0;
  let flightsPrev = 0;
  let totalDelay = 0;
  let totalDelayPrev = 0;
  let daysWithData = 0;
  let lastDate = '';
  let lastWeek = 1;
  const causes: CauseTotals = { capacity: 0, weather: 0, other: 0, disruption: 0 };
  const causesPrev: CauseTotals = { capacity: 0, weather: 0, other: 0, disruption: 0 };
  let hasRealPrevCauses = false;

  for (const wkKey of weekKeys) {
    const wk = weekly[wkKey];
    if (!wk) continue;
    const wkNum = Number(wkKey);
    const weekHasRealPrev = wk.delaysPreviousYear?.isEstimated === false;

    for (let d = 0; d < 7; d++) {
      const dateStr = wk.dates?.[d] || '';
      const f = Math.round(wk.flights?.[d] || 0);
      if (!dateStr || f <= 0) continue;
      if (Number(dateStr.slice(0, 4)) !== currentYear) continue;
      if (maxDate && dateStr > maxDate) continue;

      daysWithData++;
      if (dateStr > lastDate) {
        lastDate = dateStr;
        lastWeek = wkNum;
      }

      const cap = Math.round(wk.delays?.capacityStaffing?.[d] || 0);
      const wea = Math.round(wk.delays?.weather?.[d] || 0);
      const oth = Math.round(wk.delays?.other?.[d] || 0);
      const dis = Math.round(wk.delays?.disruption?.[d] || 0);
      const dayDelay = Math.round(wk.delays?.total?.[d] ?? (cap + wea + oth + dis));

      flights += f;
      flightsPrev += Math.round(wk.flightsPreviousYear?.[d] || 0);
      totalDelay += dayDelay;
      totalDelayPrev += Math.round(wk.delaysPreviousYear?.total?.[d] || 0);

      causes.capacity += cap;
      causes.weather += wea;
      causes.other += oth;
      causes.disruption += dis;

      if (weekHasRealPrev) {
        hasRealPrevCauses = true;
        causesPrev.capacity += Math.round(wk.delaysPreviousYear?.capacityStaffing?.[d] || 0);
        causesPrev.weather += Math.round(wk.delaysPreviousYear?.weather?.[d] || 0);
        causesPrev.other += Math.round(wk.delaysPreviousYear?.other?.[d] || 0);
        causesPrev.disruption += Math.round(wk.delaysPreviousYear?.disruption?.[d] || 0);
      }
    }
  }

  return {
    ...buildKpiResult(flights, flightsPrev, totalDelay, totalDelayPrev),
    daysWithData,
    lastDate,
    lastWeek,
    causes,
    causesPrev: hasRealPrevCauses ? causesPrev : null,
  };
}

const MONTHS_SHORT_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
const MONTHS_FULL_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/**
 * Agrège les données journalières de `accData.weekly` par mois calendaire de `currentYear`.
 */
export function computeMonthlyBreakdown(accData: AccData, currentYear: number): MonthlyBreakdownItem[] {
  const months: MonthlyBreakdownItem[] = MONTHS_SHORT_FR.map((label, monthIdx) => ({
    monthIdx,
    label,
    fullName: MONTHS_FULL_FR[monthIdx],
    hasData: false,
    flightsN: 0,
    flightsN1: 0,
    delayN: 0,
    delayN1: 0,
    avgDelayN: null,
    avgDelayN1: null,
    gapAvgPct: null,
    cap: 0,
    wea: 0,
    oth: 0,
    dis: 0,
  }));

  const weekly = accData.weekly || {};
  for (const wkKey of Object.keys(weekly)) {
    const wk = weekly[wkKey];
    if (!wk) continue;

    for (let d = 0; d < 7; d++) {
      const dateStr = wk.dates?.[d] || '';
      const f = Math.round(wk.flights?.[d] || 0);
      if (dateStr.length < 7 || f <= 0) continue;
      if (Number(dateStr.slice(0, 4)) !== currentYear) continue;

      const mIdx = Number(dateStr.slice(5, 7)) - 1;
      if (mIdx < 0 || mIdx > 11) continue;

      const item = months[mIdx];
      const cap = Math.round(wk.delays?.capacityStaffing?.[d] || 0);
      const wea = Math.round(wk.delays?.weather?.[d] || 0);
      const oth = Math.round(wk.delays?.other?.[d] || 0);
      const dis = Math.round(wk.delays?.disruption?.[d] || 0);
      const dayDelay = Math.round(wk.delays?.total?.[d] ?? (cap + wea + oth + dis));

      item.hasData = true;
      item.flightsN += f;
      item.flightsN1 += Math.round(wk.flightsPreviousYear?.[d] || 0);
      item.delayN += dayDelay;
      item.delayN1 += Math.round(wk.delaysPreviousYear?.total?.[d] || 0);
      item.cap += cap;
      item.wea += wea;
      item.oth += oth;
      item.dis += dis;
    }
  }

  for (const item of months) {
    if (!item.hasData) continue;
    item.avgDelayN = item.flightsN > 0 ? item.delayN / item.flightsN : null;
    item.avgDelayN1 = item.flightsN1 > 0 ? item.delayN1 / item.flightsN1 : null;
    item.gapAvgPct =
      item.avgDelayN !== null && item.avgDelayN1 !== null && item.avgDelayN1 > 0
        ? ((item.avgDelayN - item.avgDelayN1) / item.avgDelayN1) * 100
        : null;
  }

  return months;
}

/**
 * Agrège les données journalières de `accData.weekly` par trimestre ISO (T1..T4).
 */
export function computeQuarterlyBreakdown(accData: AccData, currentYear: number): QuarterlyBreakdownItem[] {
  const isoWeeks = getIsoWeeksInYear(currentYear);
  const defs = [
    { id: 'T1', start: 1, end: 13 },
    { id: 'T2', start: 14, end: 26 },
    { id: 'T3', start: 27, end: 39 },
    { id: 'T4', start: 40, end: isoWeeks },
  ];

  const weekly = accData.weekly || {};

  return defs.map(({ id, start, end }) => {
    let hasData = false;
    let flightsN = 0;
    let flightsN1 = 0;
    let delayN = 0;
    let delayN1 = 0;
    let maxWeekInQ = 0;

    for (let w = start; w <= end; w++) {
      const wk = weekly[String(w)];
      if (!wk) continue;

      for (let d = 0; d < 7; d++) {
        const dateStr = wk.dates?.[d] || '';
        const f = Math.round(wk.flights?.[d] || 0);
        if (!dateStr || f <= 0) continue;

        hasData = true;
        if (w > maxWeekInQ) maxWeekInQ = w;

        const cap = Math.round(wk.delays?.capacityStaffing?.[d] || 0);
        const wea = Math.round(wk.delays?.weather?.[d] || 0);
        const oth = Math.round(wk.delays?.other?.[d] || 0);
        const dis = Math.round(wk.delays?.disruption?.[d] || 0);
        const dayDelay = Math.round(wk.delays?.total?.[d] ?? (cap + wea + oth + dis));

        flightsN += f;
        flightsN1 += Math.round(wk.flightsPreviousYear?.[d] || 0);
        delayN += dayDelay;
        delayN1 += Math.round(wk.delaysPreviousYear?.total?.[d] || 0);
      }
    }

    const avgDelayN = hasData && flightsN > 0 ? delayN / flightsN : null;
    const avgDelayN1 = hasData && flightsN1 > 0 ? delayN1 / flightsN1 : null;
    const gapAvgPct =
      avgDelayN !== null && avgDelayN1 !== null && avgDelayN1 > 0
        ? ((avgDelayN - avgDelayN1) / avgDelayN1) * 100
        : null;

    const displayedEnd = hasData ? Math.min(end, maxWeekInQ) : end;

    return {
      id,
      rangeLabel: `S${start} – S${displayedEnd}`,
      hasData,
      flightsN,
      flightsN1,
      delayN,
      delayN1,
      avgDelayN,
      avgDelayN1,
      gapAvgPct,
    };
  });
}