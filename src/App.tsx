import { useState, useEffect, useMemo, useRef } from 'react';
import Header from './components/Header';
import { useDynamicManifest } from './hooks/useDynamicManifest';
import StatusBanner from './components/StatusBanner';
import KPIGlobal from './components/KPIGlobal';
import Tabs, { VALID_TABS } from './components/Tabs';
import View1 from './components/View1';
import View2 from './components/View2';
import View3 from './components/View3';
import View4 from './components/View4';
import View5 from './components/View5';
import View6 from './components/View6';
import Footer from './components/Footer';
import {
  getLastCompleteWeek,
  getWeekData,
  getDataIsoYear,
  getDefaultDataIsoYear,
  type AccData,
} from './utils/dataHelpers';
import { FRENCH_ACC, slugToAcc, accToSlug } from './utils/theme';
import { loadAllAccData, loadAvailableYears, type LoadAllResult } from './data/dataSource';

type DataSource = 'remote' | 'local' | 'loading';
type Theme = 'light' | 'dark';

interface DataWithGeneratedAt {
  [key: string]: AccData | string | undefined;
  generated_at?: string;
}

function App() {
  // ── Mise à jour dynamique du manifest PWA et des balises iOS ──────────────
  // Appelé EN PREMIER, avant tous les autres hooks, pour que le manifest
  // et le titre iOS soient corrigés dès le premier rendu.
  useDynamicManifest();

  const [data, setData] = useState<DataWithGeneratedAt | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<DataSource>('loading');
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const param = Number(new URLSearchParams(window.location.search).get('year'));
    if (Number.isInteger(param) && param >= 2026) return param;
    return getDefaultDataIsoYear();
  });
  const [isYearLoading, setIsYearLoading] = useState<boolean>(false);
  const yearCacheRef = useRef<Map<number, LoadAllResult>>(new Map());

  // ─── Charge la liste des années disponibles (une seule fois) ──────────────
  useEffect(() => {
    let cancelled = false;
    loadAvailableYears()
      .then((years) => {
        if (cancelled || years.length === 0) return;
        setAvailableYears(years);
        const param = Number(new URLSearchParams(window.location.search).get('year'));
        if (!Number.isInteger(param) || !years.includes(param)) {
          setSelectedYear(years[0]);
        }
      })
      .catch(() => {
        // Repli silencieux : l'année chargée sera ajoutée après loadAllAccData
      });
    return () => { cancelled = true; };
  }, []);

  // ─── Charge tous les ACCs de l'année sélectionnée (avec cache mémoire) ───
  useEffect(() => {
    let cancelled = false;

    const cached = yearCacheRef.current.get(selectedYear);
    if (cached) {
      setData({ ...cached.accs, generated_at: cached.generatedAt });
      setDataSource('remote');
      setIsYearLoading(false);
      return;
    }

    const loadData = async () => {
      setIsYearLoading(true);
      try {
        const result = await loadAllAccData(selectedYear);

        if (cancelled) return;

        yearCacheRef.current.set(result.activeYear, result);
        if (result.activeYear !== selectedYear) {
          yearCacheRef.current.set(selectedYear, result);
          setSelectedYear(result.activeYear);
        }
        setAvailableYears((prev) =>
          prev.includes(result.activeYear)
            ? prev
            : [...prev, result.activeYear].sort((a, b) => b - a)
        );

        setData({ ...result.accs, generated_at: result.generatedAt });
        setDataSource('remote');
        setDataError(null);
      } catch (err: any) {
        console.warn('Fallback local :', err.message);
        try {
          const fallbackData = (await import('./data/traffic_data.json')).default;
          if (!cancelled) {
            setData(fallbackData as unknown as DataWithGeneratedAt);
            setDataError(err.message);
            setDataSource('local');
          }
        } catch (fallbackErr: any) {
          if (!cancelled) {
            setDataError(`Échec du chargement distant (${err.message}) et local (${fallbackErr.message})`);
            setDataSource('local');
          }
        }
      } finally {
        if (!cancelled) setIsYearLoading(false);
      }
    };

    loadData();
    return () => { cancelled = true; };
  }, [selectedYear]);

  // ─── Routage par pathname (/reims, /brest, ...) avec fallback query ───
  const [selectedAcc, setSelectedAcc] = useState<string>(() => {
    const path = window.location.pathname.replace(/^\/|\/$/g, '');
    const fromPath = slugToAcc(path);
    if (fromPath) return fromPath;

    // Compat avec l'ancien ?acc=REIMS+ACC
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('acc');
    if (fromQuery) return fromQuery;

    return 'REIMS ACC';
  });

  // ─── Thème : light par défaut ───
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('dashboard-theme') as Theme) || 'light';
  });

  // ─── Tous les hooks doivent être appelés AVANT tout return conditionnel ───

  // Synchronisation URL ↔ ACC sélectionné (préserve ?tab= et ?year=)
  useEffect(() => {
    const slug = accToSlug(selectedAcc);
    const targetPath = `/${slug}`;
    if (window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', `${targetPath}${window.location.search}${window.location.hash}`);
    }
  }, [selectedAcc]);

  // Synchronisation URL ↔ année sélectionnée (?year= si archive)
  useEffect(() => {
    if (availableYears.length === 0) return;
    const defaultYear = availableYears[0];
    const url = new URL(window.location.href);
    if (selectedYear === defaultYear) {
      url.searchParams.delete('year');
    } else {
      url.searchParams.set('year', String(selectedYear));
    }
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [selectedYear, availableYears]);

  // Onglet actif synchronisé avec ?tab=
  const [activeTab, setActiveTab] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param && VALID_TABS.has(param)) return param;
    return 'view1';
  });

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

  // Application du thème sur <html>
  useEffect(() => {
    localStorage.setItem('dashboard-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [theme]);

  const toggleTheme = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));

  // Données de l'ACC sélectionné (null si data pas encore chargé)
  const accData: AccData | null = data ? (data[selectedAcc] as AccData) : null;

  // Date de mise à jour (extraite des données Nhost)
  const lastUpdate = useMemo(() => {
    if (data?.generated_at) return new Date(data.generated_at);
    return new Date();
  }, [data]);

  // Label de la dernière semaine complète
  const lastCompleteWeekLabel = useMemo(() => {
    if (!accData) return '';
    const weekNum = getLastCompleteWeek(accData);
    const weekData = getWeekData(accData, weekNum);
    const validDates = (weekData?.dates || []).filter(Boolean);
    if (validDates.length > 0) {
      const formatDate = (d: string) => {
        const date = new Date(d.includes('T') ? d : `${d}T00:00:00`);
        if (isNaN(date.getTime())) return '';
        return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      };
      const start = formatDate(validDates[0]);
      const end = formatDate(validDates[validDates.length - 1]);
      if (start && end) {
        return `Semaine ${weekNum} (${start} - ${end})`;
      }
    }
    return `Semaine ${weekNum}`;
  }, [accData]);

  // ─── Returns conditionnels (APRÈS tous les hooks) ───

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col" role="status" aria-label="Chargement des données">
        <div className="pt-3 sm:pt-4 px-3 sm:px-6 pb-6 max-w-screen-2xl mx-auto w-full flex-1 flex flex-col">
          {/* Header skeleton */}
          <div className="flex flex-wrap justify-between items-center gap-4 pb-4 mb-5 border-b theme-border">
            <div className="flex items-center gap-3">
              <div className="skeleton-block h-9 w-9" />
              <div className="skeleton-block h-7 w-28" />
              <div className="skeleton-block h-10 w-36" />
            </div>
            <div className="flex items-center gap-2">
              <div className="skeleton-block h-6 w-36" />
              <div className="skeleton-block h-9 w-9" />
            </div>
          </div>

          {/* KPI cards skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="theme-card p-4 sm:p-5 rounded-lg space-y-3">
                <div className="skeleton-block h-3.5 w-24" />
                <div className="skeleton-block h-8 w-32" />
                <div className="skeleton-block h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>

          {/* Tabs skeleton */}
          <div className="mb-6">
            <div className="skeleton-block h-11 w-full max-w-2xl" />
          </div>

          {/* Main chart skeleton */}
          <div className="theme-card p-5 rounded-lg space-y-4">
            <div className="skeleton-block h-5 w-64" />
            <div className="skeleton-block h-80 sm:h-96 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!accData) {
    return (
      <div className="p-6 text-center">
        <p className="mb-2">
          Données non disponibles pour <strong>{selectedAcc}</strong>
        </p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Utilisez le menu pour sélectionner un autre ACC.
        </p>
      </div>
    );
  }

  const isDsnaAcc = FRENCH_ACC.includes(selectedAcc);
  const dataYear = getDataIsoYear(accData);

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        selectedAcc={selectedAcc}
        setSelectedAcc={setSelectedAcc}
        selectedYear={dataYear}
        availableYears={availableYears}
        onYearChange={setSelectedYear}
        isYearLoading={isYearLoading}
        lastUpdate={lastUpdate}
        accList={Object.keys(data).filter(k => k !== 'generated_at')}
        lastCompleteWeekLabel={lastCompleteWeekLabel}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-6">
        {dataSource === 'local' && dataError && (
          <div
            className="theme-card p-3 text-sm flex items-center gap-2"
            style={{ color: 'var(--accent-amber)' }}
          >
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              warning
            </span>
            <span>
              Données distantes indisponibles, utilisation des données locales embarquées. ({dataError})
            </span>
          </div>
        )}

        <StatusBanner
          activeTab={activeTab}
          accData={accData}
          selectedAcc={selectedAcc}
        />

        <Tabs
          key={dataYear}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          showDsnaTab={isDsnaAcc}
          currentYear={dataYear}
          kpiSlot={activeTab !== 'view3' ? <KPIGlobal data={accData} /> : undefined}
        >
          <View1 data={accData} />
          <View2 data={accData} />
          <View3 data={accData} />
          <View4 data={accData} />
          <View6 data={accData} />
          <View5 data={data as Record<string, AccData>} selectedAcc={selectedAcc} />
        </Tabs>
      </main>

      <Footer />
    </div>
  );
}

export default App;