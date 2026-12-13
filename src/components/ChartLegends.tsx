import React from 'react';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';

interface ItemProps {
  color: string;
  label: string;
  shape?: 'dot' | 'line';
  dashed?: boolean;
  faded?: boolean;
  hidden?: boolean;
  onClick?: () => void;
}

const Item = ({ color, label, shape = 'dot', dashed = false, faded = false, hidden = false, onClick }: ItemProps) => {
  const content = (
    <>
      {shape === 'dot' && (
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      )}
      {shape === 'line' && !dashed && (
        <span className="w-4 h-0.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      )}
      {shape === 'line' && dashed && (
        <span className="w-4 h-0.5 border-t-2 border-dashed shrink-0" style={{ borderColor: color }} />
      )}
      <span>{label}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={!hidden}
        title={hidden ? `Afficher ${label}` : `Masquer ${label}`}
        className={`legend-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          hidden ? 'legend-btn-hidden' : ''
        }`}
        style={!hidden && faded ? { opacity: 0.55 } : undefined}
      >
        {content}
      </button>
    );
  }

  return (
    <span className="legend-chip" style={{ opacity: faded ? 0.55 : 1 }}>
      {content}
    </span>
  );
};

interface ContainerProps {
  children: React.ReactNode;
}

const Container = ({ children }: ContainerProps) => (
  <div className="legend-bar">
    {children}
  </div>
);

const Separator = () => (
  <span className="border-l h-3.5 mx-1" style={{ borderColor: 'var(--border-color)' }} />
);

/**
 * Légende pour la Vue 1 : 4 causes + trafic N / N-1
 */
interface CausesAndTrafficLegendProps {
  currentYear: number;
  previousYear: number;
}

export const CausesAndTrafficLegend = ({ currentYear, previousYear }: CausesAndTrafficLegendProps) => (
  <Container>
    <Item color={CAUSE_COLORS.capacity} label="Capacity" />
    <Item color={CAUSE_COLORS.weather} label="Weather" />
    <Item color={CAUSE_COLORS.other} label="Other" />
    <Item color={CAUSE_COLORS.disruption} label="Disruption" />
    <span className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
      (atténué = {previousYear})
    </span>
    <Separator />
    <Item shape="line" color="var(--line-current)" label={`Vols ${currentYear}`} />
    <Item shape="line" dashed color="var(--line-previous)" label={`Vols ${previousYear}`} />
  </Container>
);

/**
 * Légende pour la Vue 2 : Délais N / N-1 + Vols N / N-1 (cliquable)
 */
interface TrafficAndDelayLegendProps {
  currentYear: number;
  previousYear: number;
  hiddenKeys?: Set<string>;
  onToggle?: (key: string) => void;
}

export const TrafficAndDelayLegend = ({
  currentYear,
  previousYear,
  hiddenKeys,
  onToggle,
}: TrafficAndDelayLegendProps) => {
  const delayNKey = `Délai ${currentYear}`;
  const delayN1Key = `Délai ${previousYear}`;
  const volsNKey = `Vols ${currentYear}`;
  const volsN1Key = `Vols ${previousYear}`;

  return (
    <Container>
      <Item
        color={CAUSE_COLORS.capacity}
        label={delayNKey}
        hidden={hiddenKeys?.has(delayNKey)}
        onClick={onToggle ? () => onToggle(delayNKey) : undefined}
      />
      <Item
        color={CAUSE_COLORS_PREV.capacity}
        label={delayN1Key}
        hidden={hiddenKeys?.has(delayN1Key)}
        onClick={onToggle ? () => onToggle(delayN1Key) : undefined}
      />
      <Separator />
      <Item
        shape="line"
        color="var(--line-current)"
        label={volsNKey}
        hidden={hiddenKeys?.has(volsNKey)}
        onClick={onToggle ? () => onToggle(volsNKey) : undefined}
      />
      <Item
        shape="line"
        dashed
        color="var(--line-previous)"
        label={volsN1Key}
        hidden={hiddenKeys?.has(volsN1Key)}
        onClick={onToggle ? () => onToggle(volsN1Key) : undefined}
      />
    </Container>
  );
};

/**
 * Légende pour la Vue 3 : 4 causes + Vols (année N seulement, cliquable)
 */
interface CausesOnlyLegendProps {
  currentYear: number;
  hiddenKeys?: Set<string>;
  onToggle?: (key: string) => void;
}

export const CausesOnlyLegend = ({ hiddenKeys, onToggle }: CausesOnlyLegendProps) => (
  <Container>
    <Item
      color={CAUSE_COLORS.capacity}
      label="Capacity/Staffing"
      hidden={hiddenKeys?.has('Capacity/Staffing')}
      onClick={onToggle ? () => onToggle('Capacity/Staffing') : undefined}
    />
    <Item
      color={CAUSE_COLORS.weather}
      label="Weather"
      hidden={hiddenKeys?.has('Weather')}
      onClick={onToggle ? () => onToggle('Weather') : undefined}
    />
    <Item
      color={CAUSE_COLORS.other}
      label="Other"
      hidden={hiddenKeys?.has('Other')}
      onClick={onToggle ? () => onToggle('Other') : undefined}
    />
    <Item
      color={CAUSE_COLORS.disruption}
      label="Disruption"
      hidden={hiddenKeys?.has('Disruption')}
      onClick={onToggle ? () => onToggle('Disruption') : undefined}
    />
    <Separator />
    <Item
      shape="line"
      color="var(--line-current)"
      label="Vols"
      hidden={hiddenKeys?.has('Vols')}
      onClick={onToggle ? () => onToggle('Vols') : undefined}
    />
  </Container>
);

/**
 * Légende pour la Vue 4.
 *
 * - Mode S-1 (prevIsN1=false) : 4 causes S / S-1 + Vols S / S-1
 * - Mode N-1 (prevIsN1=true)  : Délai TOTAL S / N-1 + Vols S / N-1
 */
interface WeeklyLegendProps {
  selectedWeek: number;
  prevLabel?: string;
  prevIsN1?: boolean;
  hasRealPrevCauses?: boolean;
  currentYear?: number;
  previousYear?: number;
}

export const WeeklyLegend = ({
  selectedWeek,
  prevLabel = 'S-1',
  prevIsN1 = false,
  hasRealPrevCauses = false,
  currentYear,
  previousYear,
}: WeeklyLegendProps) => (
  <Container>
    {prevIsN1 && !hasRealPrevCauses ? (
      <>
        <Item
          color={CAUSE_COLORS.capacity}
          label={
            currentYear
              ? `Délai total S${selectedWeek} (${currentYear})`
              : `Délai total S${selectedWeek}`
          }
        />
        <Item
          color={CAUSE_COLORS_PREV.capacity}
          label={
            previousYear
              ? `Délai total ${previousYear}`
              : 'Délai total N-1'
          }
        />
        <Separator />
        <Item
          shape="line"
          color="var(--line-current)"
          label={
            currentYear
              ? `Vols S${selectedWeek} (${currentYear})`
              : `Vols S${selectedWeek}`
          }
        />
        <Item
          shape="line"
          dashed
          color="var(--line-previous)"
          label={previousYear ? `Vols ${previousYear}` : 'Vols N-1'}
        />
      </>
    ) : (
      <>
        <Item color={CAUSE_COLORS.capacity} label="Capacity" />
        <Item color={CAUSE_COLORS.weather} label="Weather" />
        <Item color={CAUSE_COLORS.other} label="Other" />
        <Item color={CAUSE_COLORS.disruption} label="Disruption" />
        <span className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
          (atténué = {prevIsN1 && previousYear ? previousYear : prevLabel})
        </span>
        <Separator />
        <Item
          shape="line"
          color="var(--line-current)"
          label={
            prevIsN1 && currentYear
              ? `Vols S${selectedWeek} (${currentYear})`
              : `Vols S${selectedWeek}`
          }
        />
        <Item
          shape="line"
          dashed
          color="var(--line-previous)"
          label={
            prevIsN1
              ? (previousYear ? `Vols ${previousYear}` : 'Vols N-1')
              : `Vols S${selectedWeek - 1}`
          }
        />
      </>
    )}
  </Container>
);

/**
 * Légende pour le premier graphique de la Vue 5 : Délais N / N-1
 */
interface CrnaDelayLegendProps {
  currentYear: number;
  previousYear: number;
}

export const CrnaDelayLegend = ({ currentYear, previousYear }: CrnaDelayLegendProps) => (
  <Container>
    <Item color={CAUSE_COLORS.capacity} label={`Délai ${currentYear}`} />
    <Item color={CAUSE_COLORS_PREV.capacity} label={`Délai ${previousYear}`} />
  </Container>
);
