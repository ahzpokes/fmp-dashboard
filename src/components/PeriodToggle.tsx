export type PeriodOption = '4w' | '12w' | 'year';

const OPTIONS: { id: PeriodOption; label: string }[] = [
  { id: '4w', label: '4 sem' },
  { id: '12w', label: '12 sem' },
  { id: 'year', label: '1 an' },
];

interface PeriodToggleProps {
  value: PeriodOption;
  onChange: (value: PeriodOption) => void;
}

const PeriodToggle = ({ value, onChange }: PeriodToggleProps) => {
  return (
    <div className="segmented-track text-xs">
      {OPTIONS.map(opt => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            onClick={() => onChange(opt.id)}
            className={`segmented-btn ${isActive ? 'segmented-btn-active' : ''}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};

export default PeriodToggle;