import React from 'react';
import { CAUSE_COLORS, CAUSE_COLORS_PREV } from '../utils/theme';

interface ItemProps {
  color: string;
  label: string;
  shape?: 'dot' | 'line';
  dashed?: boolean;
  faded?: boolean;
}

const Item = ({ color, label, shape = 'dot', dashed = false, faded = false }: ItemProps) => (
  <span className="legend-chip" style={{ opacity: faded ? 0.55 : 1 }}>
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
  </span>
);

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
 * Légende pour la Vue 2 : Délais N / N-1 + Vols N / N-1
 */
interface TrafficAndDelayLegendProps {
  currentYear: number;
  previousYear: number;
}

export const TrafficAndDelayLegend = ({ currentYear, previousYear }: TrafficAndDelayLegendProps) => (
  <Container>
    <Item color={CAUSE_COLORS.capacity} label={`Délai ${currentYear}`} />
    <Item color={CAUSE_COLORS_PREV.capacity} label={`Délai ${previousYear}`} />
    <Separator />
    <Item shape="line" color="var(--line-current)" label={`Vols ${currentYear}`} />
    <Item shape="line" dashed color="var(--line-previous)" label={`Vols ${previousYear}`} />
  </Container>
);

/**
 * Légende pour la Vue 3 : 4 causes + Vols (année N seulement)
 */
interface CausesOnlyLegendProps {
  currentYear: number;
}

export const CausesOnlyLegend = (_props: CausesOnlyLegendProps) => (
  <Container>
    <Item color={CAUSE_COLORS.capacity} label="Capacity/Staffing" />
    <Item color={CAUSE_COLORS.weather} label="Weather" />
    <Item color={CAUSE_COLORS.other} label="Other" />
    <Item color={CAUSE_COLORS.disruption} label="Disruption" />
    <Separator />
    <Item shape="line" color="var(--line-current)" label="Vols" />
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
  currentYear?: number;
  previousYear?: number;
}

export const WeeklyLegend = ({
  selectedWeek,
  prevLabel = 'S-1',
  prevIsN1 = false,
  currentYear,
  previousYear,
}: WeeklyLegendProps) => (
  <Container>
    {prevIsN1 ? (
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
          (atténué = {prevLabel})
        </span>
        <Separator />
        <Item shape="line" color="var(--line-current)" label={`Vols S${selectedWeek}`} />
        <Item shape="line" dashed color="var(--line-previous)" label={`Vols S${selectedWeek - 1}`} />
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
