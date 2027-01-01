/**
 * Couche d'accès aux données du dashboard.
 *
 * Charge les années N et N-1 en une seule requête GraphQL et transforme
 * les lignes journalières plates en structure AccData.
 * Si l'année N-1 dispose des 4 causes réelles en base (ex. 2026 pour 2027),
 * elles sont utilisées directement (isEstimated = false) ; sinon (ex. 2025),
 * les colonnes *_prev_year et le prorata servent de repli (isEstimated = true).
 */

import { graphqlRequest } from '../nhost';
import {
  getDefaultDataIsoYear,
  type AccData,
  type AnnualData,
  type WeeklyData,
  type DelayCause,
} from '../utils/dataHelpers';

// ─────────────────────────────────────────────────────────────
// Types bruts GraphQL
// ─────────────────────────────────────────────────────────────

interface RawDailyRow {
  acc_code: string;
  date: string;
  year: number;
  week: number;
  day_of_week: number;
  flights: number;
  flights_prev_year: number;
  delay_capacity_staffing: number;
  delay_weather: number;
  delay_other: number;
  delay_disruption: number;
  delay_total: number;
  delay_total_prev_year: number;
  updated_at?: string | null;
}

interface GraphQLResponse {
  daily_acc_data: RawDailyRow[];
}

// ─────────────────────────────────────────────────────────────
// Requête GraphQL — charge N et N-1 en une seule requête
// ─────────────────────────────────────────────────────────────

const GET_AVAILABLE_YEARS = `
  query GetAvailableYears {
    daily_acc_data(
      distinct_on: year
      where: { year: { _gte: 2026 } }
      order_by: { year: desc }
    ) {
      year
    }
  }
`;

const GET_ALL_ACC_DATA = `
  query GetAllAccData($year: Int!, $prevYear: Int!) {
    daily_acc_data(
      where: { year: { _in: [$year, $prevYear] } }
      order_by: { acc_code: asc, date: asc }
    ) {
      acc_code
      date
      year
      week
      day_of_week
      flights
      flights_prev_year
      delay_capacity_staffing
      delay_weather
      delay_other
      delay_disruption
      delay_total
      delay_total_prev_year
      updated_at
    }
  }
`;

// ─────────────────────────────────────────────────────────────
// Transformation : lignes plates (N + N-1) → AccData
// ─────────────────────────────────────────────────────────────

const DAYS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

function transformRowsToAccData(currRows: RawDailyRow[], prevRows: RawDailyRow[] = []): AccData {
  const flights = new Array(53).fill(0);
  const flightsPrev = new Array(53).fill(0);
  const cap = new Array(53).fill(0);
  const wea = new Array(53).fill(0);
  const oth = new Array(53).fill(0);
  const dis = new Array(53).fill(0);
  const total = new Array(53).fill(0);
  const totalPrev = new Array(53).fill(0);

  const capPrev = new Array(53).fill(0);
  const weaPrev = new Array(53).fill(0);
  const othPrev = new Array(53).fill(0);
  const disPrev = new Array(53).fill(0);

  const prevByWeekDay = new Map<string, RawDailyRow>();
  let prevHasRealCauses = false;
  for (const prev of prevRows) {
    prevByWeekDay.set(`${prev.week}-${prev.day_of_week}`, prev);
    if (
      prev.delay_capacity_staffing
      + prev.delay_weather
      + prev.delay_other
      + prev.delay_disruption > 0
    ) {
      prevHasRealCauses = true;
    }
  }

  const weekly: WeeklyData = {};

  for (const row of currRows) {
    const wIdx = row.week - 1;
    if (wIdx < 0 || wIdx > 52) continue;

    const prevRow = prevByWeekDay.get(`${row.week}-${row.day_of_week}`);
    const flightsPrevDay = prevRow && prevRow.flights > 0 ? prevRow.flights : row.flights_prev_year;
    const totalPrevDay = prevRow ? prevRow.delay_total : row.delay_total_prev_year;

    flights[wIdx] += row.flights;
    flightsPrev[wIdx] += flightsPrevDay;
    cap[wIdx] += row.delay_capacity_staffing;
    wea[wIdx] += row.delay_weather;
    oth[wIdx] += row.delay_other;
    dis[wIdx] += row.delay_disruption;
    total[wIdx] += row.delay_total;
    totalPrev[wIdx] += totalPrevDay;

    if (prevHasRealCauses && prevRow) {
      capPrev[wIdx] += prevRow.delay_capacity_staffing;
      weaPrev[wIdx] += prevRow.delay_weather;
      othPrev[wIdx] += prevRow.delay_other;
      disPrev[wIdx] += prevRow.delay_disruption;
    }

    const weekKey = String(row.week);
    if (!weekly[weekKey]) {
      weekly[weekKey] = {
        days: DAYS_FR,
        dates: new Array(7).fill(''),
        flights: new Array(7).fill(0),
        flightsPreviousYear: new Array(7).fill(0),
        delays: {
          capacityStaffing: new Array(7).fill(0),
          weather: new Array(7).fill(0),
          other: new Array(7).fill(0),
          disruption: new Array(7).fill(0),
          total: new Array(7).fill(0),
        },
        delaysPreviousYear: {
          capacityStaffing: new Array(7).fill(0),
          weather: new Array(7).fill(0),
          other: new Array(7).fill(0),
          disruption: new Array(7).fill(0),
          total: new Array(7).fill(0),
          isEstimated: !prevHasRealCauses,
        },
      };
    }

    const wd = row.day_of_week;
    if (wd < 0 || wd > 6) continue;

    const w = weekly[weekKey];
    w.dates[wd] = row.date;
    w.flights[wd] = row.flights;
    w.flightsPreviousYear[wd] = flightsPrevDay;
    w.delays.capacityStaffing[wd] = row.delay_capacity_staffing;
    w.delays.weather[wd] = row.delay_weather;
    w.delays.other[wd] = row.delay_other;
    w.delays.disruption[wd] = row.delay_disruption;
    w.delays.total[wd] = row.delay_total;
    w.delaysPreviousYear!.total![wd] = totalPrevDay;

    if (prevHasRealCauses && prevRow) {
      w.delaysPreviousYear!.capacityStaffing![wd] = prevRow.delay_capacity_staffing;
      w.delaysPreviousYear!.weather![wd] = prevRow.delay_weather;
      w.delaysPreviousYear!.other![wd] = prevRow.delay_other;
      w.delaysPreviousYear!.disruption![wd] = prevRow.delay_disruption;
    }
  }

  // Estimation N-1 hebdomadaire uniquement si les 4 causes réelles de N-1 sont absentes
  if (!prevHasRealCauses) {
    for (const weekKey of Object.keys(weekly)) {
      const w = weekly[weekKey];
      const totalN = w.delays.total;
      const prevN = w.delaysPreviousYear!;
      for (let i = 0; i < 7; i++) {
        const totN = totalN[i] ?? 0;
        const totN1 = prevN.total![i] ?? 0;
        if (totN > 0 && totN1 > 0) {
          const ratio = totN1 / totN;
          prevN.capacityStaffing![i] = Math.round((w.delays.capacityStaffing[i] ?? 0) * ratio);
          prevN.weather![i] = Math.round((w.delays.weather[i] ?? 0) * ratio);
          prevN.other![i] = Math.round((w.delays.other[i] ?? 0) * ratio);
          prevN.disruption![i] = Math.round((w.delays.disruption[i] ?? 0) * ratio);
        }
      }
    }
  }

  const delaysAnnual: DelayCause = {
    capacityStaffing: cap,
    weather: wea,
    other: oth,
    disruption: dis,
    total,
  };

  const delaysPrevAnnual: DelayCause = prevHasRealCauses
    ? {
        capacityStaffing: capPrev,
        weather: weaPrev,
        other: othPrev,
        disruption: disPrev,
        total: totalPrev,
        isEstimated: false,
      }
    : {
        capacityStaffing: totalPrev.map(t => Math.round(t * 0.70)),
        weather: totalPrev.map(t => Math.round(t * 0.20)),
        other: totalPrev.map(t => Math.round(t * 0.10)),
        disruption: totalPrev.map(() => 0),
        total: totalPrev,
        isEstimated: true,
      };

  const annual: AnnualData = {
    weeks: Array.from({ length: 53 }, (_, i) => i + 1),
    flights,
    flightsPreviousYear: flightsPrev,
    delays: delaysAnnual,
    delaysPreviousYear: delaysPrevAnnual,
    totalDelaysPreviousYear: totalPrev,
  };

  return { annual, weekly };
}

// ─────────────────────────────────────────────────────────────
// Fonction publique : charge tous les ACCs en une requête
// ─────────────────────────────────────────────────────────────

export interface LoadAllResult {
  accs: Record<string, AccData>;
  generatedAt: string;
  activeYear: number;
}

/**
 * Retourne la liste des années ISO consultables en base (>= 2026),
 * triées de la plus récente à la plus ancienne.
 */
export async function loadAvailableYears(): Promise<number[]> {
  const result = await graphqlRequest<{ daily_acc_data: Array<{ year: number }> }>(
    GET_AVAILABLE_YEARS
  );
  const years = (result.daily_acc_data ?? [])
    .map(r => Number(r.year))
    .filter(y => Number.isInteger(y) && y >= 2026);
  return Array.from(new Set(years)).sort((a, b) => b - a);
}

/**
 * Charge tous les ACCs de l'année active (et N-1) en une requête GraphQL.
 * Retourne un objet { [accCode]: AccData } + la date de mise à jour.
 */
export async function loadAllAccData(
  year: number = getDefaultDataIsoYear()
): Promise<LoadAllResult> {
  const result = await graphqlRequest<GraphQLResponse>(GET_ALL_ACC_DATA, {
    year,
    prevYear: year - 1,
  });
  let rows = result.daily_acc_data ?? [];

  // Repli sur l'année ISO précédente si la nouvelle année ISO vient de démarrer sans données
  let activeYear = year;
  if (!rows.some(r => r.year === year) && rows.some(r => r.year === year - 1)) {
    activeYear = year - 1;
    const prevResult = await graphqlRequest<GraphQLResponse>(GET_ALL_ACC_DATA, {
      year: activeYear,
      prevYear: activeYear - 1,
    });
    if ((prevResult.daily_acc_data ?? []).length > 0) {
      rows = prevResult.daily_acc_data;
    }
  }

  // Grouper les lignes par ACC en séparant N et N-1
  const groupedCurr: Record<string, RawDailyRow[]> = {};
  const groupedPrev: Record<string, RawDailyRow[]> = {};
  let latestDate = '';
  let latestUpdatedAtMs = 0;

  for (const row of rows) {
    if (row.updated_at) {
      const updatedMs = Date.parse(row.updated_at);
      if (!Number.isNaN(updatedMs) && updatedMs > latestUpdatedAtMs) {
        latestUpdatedAtMs = updatedMs;
      }
    }
    if (row.year === activeYear) {
      if (!groupedCurr[row.acc_code]) groupedCurr[row.acc_code] = [];
      groupedCurr[row.acc_code].push(row);
      if (row.date > latestDate) latestDate = row.date;
    } else if (row.year === activeYear - 1) {
      if (!groupedPrev[row.acc_code]) groupedPrev[row.acc_code] = [];
      groupedPrev[row.acc_code].push(row);
    }
  }

  // Transformer chaque groupe en AccData
  const accs: Record<string, AccData> = {};
  for (const [accCode, currRows] of Object.entries(groupedCurr)) {
    accs[accCode] = transformRowsToAccData(currRows, groupedPrev[accCode] || []);
  }

  const generatedAt =
    latestUpdatedAtMs > 0
      ? new Date(latestUpdatedAtMs).toISOString()
      : latestDate
        ? new Date(latestDate + 'T00:00:00').toISOString()
        : new Date().toISOString();

  return { accs, generatedAt, activeYear };
}
