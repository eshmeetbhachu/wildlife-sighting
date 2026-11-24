import type { SpeciesGroup } from '../types';

export type FilterGroup = SpeciesGroup | 'unknown';
export type DatePreset = 'any' | 'week' | 'month' | 'year' | 'custom';

export const FILTER_GROUPS: { value: FilterGroup; label: string }[] = [
  { value: 'bird', label: 'Birds' },
  { value: 'mammal', label: 'Mammals' },
  { value: 'reptile', label: 'Reptiles' },
  { value: 'amphibian', label: 'Amphibians' },
  { value: 'insect', label: 'Insects' },
  { value: 'other', label: 'Other' },
  { value: 'unknown', label: 'Needs ID' },
];

export const DATE_PRESETS: { value: DatePreset; label: string; days?: number }[] = [
  { value: 'any', label: 'Any time' },
  { value: 'week', label: 'Past week', days: 7 },
  { value: 'month', label: 'Past month', days: 30 },
  { value: 'year', label: 'Past year', days: 365 },
  { value: 'custom', label: 'Custom dates' },
];

export type Filters = {
  groups: FilterGroup[];
  speciesId: number | null;
  when: DatePreset;
  // yyyy-mm-dd, only used with the custom preset
  from: string;
  to: string;
};

const groupValues = new Set(FILTER_GROUPS.map((g) => g.value));
const presetValues = new Set(DATE_PRESETS.map((p) => p.value));

// filters live in the url, so links can be shared and the back button undoes a change
export function readFilters(params: URLSearchParams): Filters {
  const when = params.get('when') as DatePreset;
  const speciesId = Number(params.get('species'));

  return {
    groups: (params.get('group')?.split(',') ?? []).filter((g): g is FilterGroup =>
      groupValues.has(g as FilterGroup),
    ),
    speciesId: Number.isInteger(speciesId) && speciesId > 0 ? speciesId : null,
    when: presetValues.has(when) ? when : 'any',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
  };
}

export function writeFilters(current: URLSearchParams, filters: Filters) {
  const params = new URLSearchParams(current);
  const set = (key: string, value: string | null) =>
    value ? params.set(key, value) : params.delete(key);

  set('group', filters.groups.join(','));
  set('species', filters.speciesId ? String(filters.speciesId) : null);
  set('when', filters.when === 'any' ? null : filters.when);
  set('from', filters.when === 'custom' ? filters.from : null);
  set('to', filters.when === 'custom' ? filters.to : null);

  return params;
}

export function countActiveFilters(filters: Filters) {
  return filters.groups.length + (filters.speciesId ? 1 : 0) + (filters.when !== 'any' ? 1 : 0);
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// what the api expects; dates are rounded to whole days so the query key stays stable all day
export function toApiParams(filters: Filters): Record<string, string> {
  const params: Record<string, string> = {};

  if (filters.groups.length) params.group = filters.groups.join(',');
  if (filters.speciesId) params.speciesId = String(filters.speciesId);

  const preset = DATE_PRESETS.find((p) => p.value === filters.when);

  if (preset?.days) {
    const from = startOfDay(new Date());
    from.setDate(from.getDate() - preset.days);
    params.from = from.toISOString();
  }

  if (filters.when === 'custom') {
    if (filters.from) params.from = new Date(`${filters.from}T00:00`).toISOString();

    if (filters.to) {
      // the end date is inclusive, so search up to the start of the next day
      const to = new Date(`${filters.to}T00:00`);
      to.setDate(to.getDate() + 1);
      params.to = to.toISOString();
    }
  }

  return params;
}
