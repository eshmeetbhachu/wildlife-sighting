import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useId, useState, type KeyboardEvent } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { apiFetch } from '../../lib/api';
import { groupLabels } from '../../lib/format';
import type { Species } from '../../types';

type SpeciesPickerProps = {
  value: Species | null;
  onChange: (species: Species | null) => void;
  disabled?: boolean;
  error?: string;
};

// type-ahead search over the species table, keyboard friendly (arrows, enter, escape)
export function SpeciesPicker({ value, onChange, disabled, error }: SpeciesPickerProps) {
  const id = useId();
  const listId = `${id}-list`;

  const [query, setQuery] = useState(value?.commonName ?? '');
  const [open, setOpen] = useState(false);

  // when the species is set from outside (like a suggestion chip), show its name in the box
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    if (value) setQuery(value.commonName);
  }

  const [active, setActive] = useState(0);
  const search = useDebouncedValue(query.trim(), 200);

  const { data: results = [] } = useQuery({
    queryKey: ['species', search],
    queryFn: () =>
      apiFetch<{ species: Species[] }>(`/species?q=${encodeURIComponent(search)}`).then(
        (d) => d.species,
      ),
    enabled: open,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });

  function select(species: Species) {
    onChange(species);
    setQuery(species.commonName);
    setOpen(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault();
      select(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const showList = open && !disabled && results.length > 0;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        Species
      </label>

      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          placeholder="Start typing, e.g. kingfisher"
          disabled={disabled}
          value={disabled ? '' : query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
            if (value) onChange(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          className={`h-10 w-full rounded-lg border bg-surface px-3 text-sm outline-none transition-colors placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 ${
            error ? 'border-danger' : 'border-line'
          }`}
        />

        {showList && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-line bg-surface p-1 shadow-lg"
          >
            {results.map((species, i) => (
              <li
                key={species.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown instead of click so the input doesn't blur and close the list first
                onMouseDown={(e) => {
                  e.preventDefault();
                  select(species);
                }}
                onMouseEnter={() => setActive(i)}
                className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? 'bg-accent-soft' : ''}`}
              >
                <p className="text-sm font-medium">{species.commonName}</p>
                <p className="text-xs text-muted">
                  <i>{species.scientificName}</i> · {groupLabels[species.group]}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : (
        value &&
        !disabled && (
          <p className="text-xs text-muted">
            <i>{value.scientificName}</i> · {groupLabels[value.group]}
          </p>
        )
      )}
    </div>
  );
}
