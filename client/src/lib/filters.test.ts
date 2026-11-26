import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  countActiveFilters,
  readFilters,
  toApiParams,
  writeFilters,
  type Filters,
} from './filters';

const none: Filters = { groups: [], speciesId: null, when: 'any', from: '', to: '' };

describe('filters in the url', () => {
  it('reads valid values and ignores junk', () => {
    const filters = readFilters(
      new URLSearchParams('group=bird,dragon,unknown&species=12&when=week&from=x'),
    );

    expect(filters).toEqual({
      groups: ['bird', 'unknown'],
      speciesId: 12,
      when: 'week',
      from: 'x',
      to: '',
    });
    expect(readFilters(new URLSearchParams('species=-3&when=forever'))).toEqual(none);
  });

  it('writes filters back, keeping other params and dropping empty ones', () => {
    const params = writeFilters(new URLSearchParams('lat=30&s=abc&when=week'), {
      ...none,
      groups: ['mammal'],
      when: 'custom',
      from: '2026-11-01',
      to: '2026-11-10',
    });

    expect(params.get('lat')).toBe('30');
    expect(params.get('s')).toBe('abc');
    expect(params.get('group')).toBe('mammal');
    expect(params.get('from')).toBe('2026-11-01');
    expect(readFilters(params).when).toBe('custom');

    // custom dates only belong to the custom preset
    const back = writeFilters(params, { ...readFilters(params), when: 'any' });
    expect(back.has('from')).toBe(false);
    expect(back.has('when')).toBe(false);
  });

  it('counts active filters', () => {
    expect(countActiveFilters(none)).toBe(0);
    expect(countActiveFilters({ ...none, groups: ['bird', 'insect'], when: 'month' })).toBe(3);
  });
});

describe('filters for the api', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('turns a preset into a start date rounded to the day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 26, 15, 30));

    const params = toApiParams({ ...none, when: 'week', groups: ['bird'] });

    expect(params.group).toBe('bird');
    expect(new Date(params.from!)).toEqual(new Date(2026, 10, 19));
  });

  it('makes the custom end date inclusive', () => {
    const params = toApiParams({ ...none, when: 'custom', from: '2026-11-01', to: '2026-11-10' });

    expect(new Date(params.from!)).toEqual(new Date(2026, 10, 1));
    expect(new Date(params.to!)).toEqual(new Date(2026, 10, 11));
  });
});
