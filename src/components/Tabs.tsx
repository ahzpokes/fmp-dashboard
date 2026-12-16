import React, { useEffect, useRef, ReactNode } from 'react';
import { getDefaultDataIsoYear } from '../utils/dataHelpers';

interface TabsProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tabId: string) => void;
  showDsnaTab?: boolean;
  currentYear?: number;
  kpiSlot?: ReactNode;
}

export const VALID_TABS = new Set(['view1', 'view2', 'view3', 'view4', 'view6', 'view5']);

const TAB_ICONS: Record<string, string> = {
  view1: 'monitoring',
  view2: 'bar_chart',
  view3: 'pie_chart',
  view4: 'date_range',
  view6: 'calendar_month',
  view5: 'leaderboard',
};

const Tabs = ({
  children,
  activeTab,
  onTabChange,
  showDsnaTab = true,
  currentYear: propYear,
  kpiSlot,
}: TabsProps) => {
  const currentYear = propYear ?? getDefaultDataIsoYear();
  const previousYear = currentYear - 1;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileTabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const shortYear = String(currentYear).slice(-2);
  const shortPrevYear = String(previousYear).slice(-2);

  const tabs = [
    { id: 'view1', label: 'Synthèse Globale', shortLabel: 'Synth.' },
    { id: 'view2', label: `Comparaison ${currentYear} vs ${previousYear}`, shortLabel: `${shortYear}/${shortPrevYear}` },
    { id: 'view3', label: 'Analyse des Causes', shortLabel: 'Causes' },
    { id: 'view4', label: 'Focus Hebdomadaire', shortLabel: 'Hebdo' },
    { id: 'view6', label: 'Calendrier', shortLabel: 'Calend.' },
    ...(showDsnaTab ? [{ id: 'view5', label: 'DSNA', shortLabel: 'DSNA' }] : []),
  ];

  useEffect(() => {
    if (!showDsnaTab && activeTab === 'view5') {
      onTabChange('view1');
    }
  }, [showDsnaTab, activeTab, onTabChange]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    refs: React.MutableRefObject<(HTMLButtonElement | null)[]>
  ) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      onTabChange(tabs[nextIndex].id);
      refs.current[nextIndex]?.focus();
    }
  };

  const childrenArray = React.Children.toArray(children).filter(Boolean);
  const visibleChildren = showDsnaTab ? childrenArray : childrenArray.slice(0, 5);

  return (
    <>
      {/* Navigation tablette / desktop (Stitch horizontal tabs-with-icon) */}
      <nav aria-label="Vues analytiques RADIS" className="hidden sm:flex sm:justify-center">
        <div className="tabs-bar" role="tablist" aria-label="Vues analytiques">
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[index] = el; }}
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index, tabRefs)}
                className={`tab-pill focus:outline-none ${
                  isSelected ? 'tab-pill-active' : ''
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {TAB_ICONS[tab.id] ?? 'leaderboard'}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bandeau KPI annuel placé sous les onglets sur desktop (ou en haut de vue sur mobile) */}
      {kpiSlot}

      {/* Contenu des vues */}
      <div>
        {visibleChildren.map((child, index) => {
          const tabId = tabs[index]?.id ?? `view${index + 1}`;
          const isActive = activeTab === tabId;
          return (
            <div key={tabId} role="tabpanel" className={isActive ? 'block' : 'hidden'}>
              {React.isValidElement<{ isActive?: boolean }>(child)
                ? React.cloneElement(child, { isActive })
                : child}
            </div>
          );
        })}
      </div>

      {/* Barre inférieure fixe mobile Stitch : grille 5/6 colonnes avec icône + libellé court */}
      <nav
        className="sm:hidden fixed inset-x-3 z-30 rounded-2xl p-1 border theme-border"
        style={{
          backgroundColor: 'var(--bg-card)',
          bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        }}
        aria-label="Vues analytiques RADIS"
      >
        <div
          role="tablist"
          aria-label="Vues du tableau de bord"
          className={`grid w-full gap-0.5 ${showDsnaTab ? 'grid-cols-6' : 'grid-cols-5'}`}
        >
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { mobileTabRefs.current[index] = el; }}
                role="tab"
                aria-selected={isSelected}
                aria-label={tab.label}
                title={tab.label}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index, mobileTabRefs)}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-medium transition-colors"
                style={
                  isSelected
                    ? { backgroundColor: 'var(--brand-primary)', color: 'var(--brand-on-primary)' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {TAB_ICONS[tab.id] ?? 'leaderboard'}
                </span>
                <span className="truncate max-w-full leading-tight">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

export default Tabs;
