import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { getDefaultDataIsoYear } from '../utils/dataHelpers';

interface TabsProps {
  children: ReactNode;
  showDsnaTab?: boolean;
  currentYear?: number;
}

const VALID_TABS = new Set(['view1', 'view2', 'view3', 'view4', 'view6', 'view5']);

const TabIcon = ({ id }: { id: string }) => {
  switch (id) {
    case 'view1':
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 13h4l3-7 4 12 2-5h3" />
        </svg>
      );
    case 'view2':
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 3v18h18M7 16v-4m4 4V8m4 8v-6m4 6V5" />
        </svg>
      );
    case 'view3':
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
        </svg>
      );
    case 'view4':
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case 'view6':
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
        </svg>
      );
    default:
      return (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      );
  }
};

const Tabs = ({ children, showDsnaTab = true, currentYear: propYear }: TabsProps) => {
  const [activeTab, setActiveTab] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param && VALID_TABS.has(param) && (showDsnaTab || param !== 'view5')) {
      return param;
    }
    return 'view1';
  });

  useEffect(() => {
    if (!showDsnaTab && activeTab === 'view5') {
      setActiveTab('view1');
    }
  }, [showDsnaTab, activeTab]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeTab === 'view1') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', activeTab);
    }
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [activeTab]);

  const currentYear = propYear ?? getDefaultDataIsoYear();
  const previousYear = currentYear - 1;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileTabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabs = [
    { id: 'view1', label: 'Synthèse Globale', shortLabel: 'Synthèse' },
    { id: 'view2', label: `Comparaison ${currentYear} vs ${previousYear}`, shortLabel: `${currentYear} vs ${previousYear}` },
    { id: 'view3', label: 'Analyse des Causes', shortLabel: 'Causes' },
    { id: 'view4', label: 'Focus Hebdomadaire', shortLabel: 'Hebdo' },
    { id: 'view6', label: 'Calendrier', shortLabel: 'Calendrier' },
    ...(showDsnaTab ? [{ id: 'view5', label: 'DSNA', shortLabel: 'DSNA' }] : []),
  ];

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
      setActiveTab(tabs[nextIndex].id);
      refs.current[nextIndex]?.focus();
    }
  };

  const childrenArray = React.Children.toArray(children).filter(Boolean);
  const visibleChildren = showDsnaTab ? childrenArray : childrenArray.slice(0, 5);

  return (
    <>
      {/* Navigation tablette / desktop */}
      <div className="hidden sm:flex sm:justify-center mb-6">
        <div className="tabs-bar" role="tablist" aria-label="Vues du tableau de bord">
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[index] = el; }}
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index, tabRefs)}
                className={`tab-pill focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  isSelected ? 'tab-pill-active' : ''
                }`}
              >
                <TabIcon id={tab.id} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenu des vues */}
      <div>
        {visibleChildren.map((child, index) => {
          const tabId = tabs[index]?.id ?? `view${index + 1}`;
          const isActive = activeTab === tabId;
          return (
            <div key={tabId} className={isActive ? 'block' : 'hidden'}>
              {React.isValidElement<{ isActive?: boolean }>(child)
                ? React.cloneElement(child, { isActive })
                : child}
            </div>
          );
        })}
      </div>

      {/* Barre inférieure fixe mobile : icônes + libellé déplié sur l'onglet actif */}
      <nav className="mobile-bottom-nav sm:hidden" aria-label="Navigation des vues">
        <div className="mobile-bottom-dock" role="tablist" aria-label="Vues du tableau de bord">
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
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index, mobileTabRefs)}
                className={`mobile-tab-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  isSelected ? 'mobile-tab-btn-active' : ''
                }`}
              >
                <TabIcon id={tab.id} />
                {isSelected && (
                  <span className="mobile-tab-label">{tab.shortLabel}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

export default Tabs;
