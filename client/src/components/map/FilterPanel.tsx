import { DATE_PRESETS, FILTER_GROUPS, countActiveFilters, type Filters } from '../../lib/filters';
import { useSpecies } from '../../lib/queries';
import { SpeciesPicker } from '../sightings/SpeciesPicker';

type FilterPanelProps = {
  filters: Filters;
  onChange: (filters: Filters) => void;
};

const inputClass =
  'h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';

export function FilterPanel({ filters, onChange }: FilterPanelProps) {
  // a shared link only carries the species id, this looks up its name for the picker
  const { data: species } = useSpecies(filters.speciesId);

  const update = (changes: Partial<Filters>) => onChange({ ...filters, ...changes });

  function toggleGroup(group: Filters['groups'][number]) {
    const groups = filters.groups.includes(group)
      ? filters.groups.filter((g) => g !== group)
      : [...filters.groups, group];
    update({ groups });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Filters</h2>
        {countActiveFilters(filters) > 0 && (
          <button
            onClick={() => onChange({ groups: [], speciesId: null, when: 'any', from: '', to: '' })}
            className="text-xs font-medium text-accent hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* the coloured dots double as the map legend */}
      <div className="flex flex-wrap gap-1.5">
        {FILTER_GROUPS.map(({ value, label }) => {
          const active = filters.groups.includes(value);
          return (
            <button
              key={value}
              aria-pressed={active}
              onClick={() => toggleGroup(value)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active ? 'border-accent bg-accent-soft' : 'border-line hover:bg-accent-soft'
              }`}
            >
              <span className="size-2 rounded-full" style={{ background: `var(--g-${value})` }} />
              {label}
            </button>
          );
        })}
      </div>

      {/* remounts once the species name has loaded, so the input shows it */}
      <SpeciesPicker
        key={species?.id ?? 'none'}
        value={species && filters.speciesId ? species : null}
        onChange={(picked) => update({ speciesId: picked?.id ?? null })}
      />

      <div className="space-y-1.5">
        <label htmlFor="when" className="block text-sm font-medium">
          When
        </label>
        <select
          id="when"
          value={filters.when}
          onChange={(e) => update({ when: e.target.value as Filters['when'] })}
          className={inputClass}
        >
          {DATE_PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        {filters.when === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="space-y-1 text-xs text-muted">
              From
              <input
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => update({ from: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs text-muted">
              To
              <input
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => update({ to: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
