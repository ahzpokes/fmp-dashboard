import { useMemo } from 'react';
import { FRENCH_ACC } from '../utils/theme';
import { useIsMobile } from '../hooks/useIsMobile';
import '../../logo.css';

type Theme = 'light' | 'dark';

interface HeaderProps {
  selectedAcc: string;
  setSelectedAcc: (acc: string) => void;
  selectedYear: number;
  availableYears: number[];
  onYearChange: (year: number) => void;
  isYearLoading?: boolean;
  lastUpdate: Date;
  accList: string[];
  lastCompleteWeekLabel: string;
  theme: Theme;
  toggleTheme: () => void;
}

const RadisLogo = () => (
  <span
    className="radis-logo-inline radis-logo-inline--header pointer-events-none"
    aria-hidden="true"
  >
    <img
      src="/logo.svg?v=2"
      alt=""
      className="radis-logo-inline-svg"
      draggable={false}
    />
  </span>
);

const formatShortTimestamp = (date: Date): string => {
  if (isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
};

const Header = ({
  selectedAcc,
  setSelectedAcc,
  selectedYear,
  availableYears,
  onYearChange,
  isYearLoading = false,
  lastUpdate,
  accList,
  lastCompleteWeekLabel,
  theme,
  toggleTheme,
}: HeaderProps) => {
  const isMobile = useIsMobile();
  const yearOptions = availableYears.length > 0 ? availableYears : [selectedYear];
  const { dsnaAccs, otherAccs } = useMemo(() => {
    const dsna = accList.filter((acc) => FRENCH_ACC.includes(acc));
    const others = accList.filter((acc) => !FRENCH_ACC.includes(acc));
    return { dsnaAccs: dsna, otherAccs: others };
  }, [accList]);

  const compactWeekLabel = lastCompleteWeekLabel
    ? lastCompleteWeekLabel.replace(/^Semaine\s+/i, 'S')
    : '';

  return (
    <header
      className="sticky top-0 z-20 border-b theme-border"
      style={{ backgroundColor: 'var(--bg-card)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        {/* Ligne 1 : Logo RADIS + mot RADIS + Sélecteur ACC (+ bouton thème sur mobile) */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <RadisLogo />

              <svg
                viewBox="0 0 680 170"
                className="radis-text-svg w-[88px] h-[22px] sm:w-[120px] sm:h-[30px]"
                aria-hidden="true"
              >
                <text
                  x="340"
                  y="150"
                  textAnchor="middle"
                  fontFamily="Arial Black, Helvetica, sans-serif"
                  fontSize="170"
                  fontWeight="900"
                  fill="#1B3A5C"
                  textLength="680"
                  lengthAdjust="spacingAndGlyphs"
                  className="radis-text-fill"
                >
                  RADIS
                </text>
              </svg>
            </div>

            <div
              className="hidden sm:block h-6 w-px shrink-0"
              style={{ backgroundColor: 'var(--border-color)' }}
              aria-hidden="true"
            />

            <label className="inline-flex items-center min-w-0">
              <span className="sr-only">Centre ACC</span>
              <select
                aria-label="Centre ACC"
                value={selectedAcc}
                onChange={(e) => setSelectedAcc(e.target.value)}
                className="
                  h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-[13px] font-semibold min-w-0 max-w-[126px] sm:max-w-xs
                  rounded-[8px] border cursor-pointer
                  focus:outline-none
                "
                style={{
                  backgroundColor: 'var(--bg-card-alt)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-color)',
                }}
              >
                {dsnaAccs.length > 0 && (
                  <optgroup label="DSNA">
                    {dsnaAccs.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </optgroup>
                )}

                {otherAccs.length > 0 && (
                  <optgroup label="Eurocontrol ACC">
                    {otherAccs.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>

            <label className="inline-flex items-center shrink-0">
              <span className="sr-only">Année de référence</span>
              <select
                aria-label="Année de référence"
                value={selectedYear}
                disabled={isYearLoading}
                onChange={(e) => onYearChange(Number(e.target.value))}
                className={`
                  h-8 sm:h-9 px-2 sm:px-2.5 text-xs sm:text-[13px] font-mono font-semibold tabular-nums
                  rounded-[8px] border cursor-pointer focus:outline-none
                  ${isYearLoading ? 'opacity-60 cursor-wait' : ''}
                `}
                style={{
                  backgroundColor: 'var(--bg-card-alt)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-color)',
                }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {isMobile ? String(y) : `${y} vs ${y - 1}`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Bouton thème sur mobile uniquement (sur desktop il est dans la zone droite) */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded-[8px] control-surface shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>

        {/* Ligne 2 mobile : pilule semaine + horodatage compact */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          {compactWeekLabel ? (
            <span
              role="status"
              className="inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-medium tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber-fg)',
              }}
            >
              {compactWeekLabel}
            </span>
          ) : (
            <span />
          )}
          <span className="font-mono text-[11px] theme-text-muted tabular-nums whitespace-nowrap">
            {formatShortTimestamp(lastUpdate)}
          </span>
        </div>

        {/* Zone droite Desktop : horodatage + pilule semaine + toggle thème */}
        <div className="hidden sm:flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 theme-text-secondary px-2 py-1">
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              schedule
            </span>
            <span className="font-mono text-xs tabular-nums whitespace-nowrap">
              MàJ {lastUpdate.toLocaleString('fr-FR')}
            </span>
          </div>

          {lastCompleteWeekLabel && (
            <span
              role="status"
              className="inline-flex items-center px-2.5 py-1 rounded-full font-mono text-xs font-medium tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber-fg)',
              }}
            >
              {lastCompleteWeekLabel}
            </span>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] control-surface shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
