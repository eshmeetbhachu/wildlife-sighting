import type { SpeciesGroup } from '../types';

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

// "5 minutes ago", "yesterday", "2 weeks ago"
export function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;

  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }

  return 'just now';
}

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDateTime(iso: string) {
  return dateTime.format(new Date(iso));
}

// the value format a <input type="datetime-local"> expects, in the user's own time zone
export function toDateTimeInputValue(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export const groupLabels: Record<SpeciesGroup, string> = {
  bird: 'Bird',
  mammal: 'Mammal',
  reptile: 'Reptile',
  amphibian: 'Amphibian',
  insect: 'Insect',
  other: 'Other',
};
