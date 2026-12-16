/**
 * Palette de couleurs centralisée pour tout le dashboard.
 */

export const CAUSE_COLORS = {
  capacity: 'var(--cause-capacity)',
  weather: 'var(--cause-weather)',
  other: 'var(--cause-other)',
  disruption: 'var(--cause-disruption)',
};

export const CAUSE_COLORS_PREV = {
  capacity: 'var(--cause-capacity-prev)',
  weather: 'var(--cause-weather-prev)',
  other: 'var(--cause-other-prev)',
  disruption: 'var(--cause-disruption-prev)',
};

export const COMPARISON_COLORS = {
  current: 'var(--line-current)',
  previous: 'var(--line-previous)',
};

export const PIE_COLORS = [
  CAUSE_COLORS.capacity,
  CAUSE_COLORS.weather,
  CAUSE_COLORS.other,
  CAUSE_COLORS.disruption,
];

export const CAUSE_LABELS = {
  capacityStaffing: 'Capacity / Staffing',
  weather: 'Weather',
  other: 'Other',
  disruption: 'Disruption',
};

export const FRENCH_ACC = [
  'BREST ACC',
  'BORDEAUX ACC',
  'MARSEILLE ACC',
  'REIMS ACC',
  'PARIS ACC',
];

/**
 * Mapping slug d'URL ↔ nom d'ACC
 * Utilisé pour le routage par chemin (/reims, /brest, etc.)
 */
export const ACC_SLUGS: Record<string, string> = {
  'brest': 'BREST ACC',
  'bordeaux': 'BORDEAUX ACC',
  'marseille': 'MARSEILLE ACC',
  'reims': 'REIMS ACC',
  'paris': 'PARIS ACC',
};

export const slugToAcc = (slug: string): string | null => {
  if (!slug) return null;
  return ACC_SLUGS[slug.toLowerCase()] || null;
};

export const accToSlug = (acc: string): string => {
  const found = Object.keys(ACC_SLUGS).find(k => ACC_SLUGS[k] === acc);
  return found || 'reims';
};