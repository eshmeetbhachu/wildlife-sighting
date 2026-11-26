import { afterEach, describe, expect, it, vi } from 'vitest';
import { timeAgo, toDateTimeInputValue } from './format';
import { locationHintFor } from './photo';

describe('dates', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('says how long ago something happened', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-26T12:00:00Z'));

    expect(timeAgo('2026-11-26T11:59:30Z')).toBe('just now');
    expect(timeAgo('2026-11-26T11:55:00Z')).toMatch(/5 minutes ago/);
    expect(timeAgo('2026-11-19T12:00:00Z')).toMatch(/last week|1 week ago/);
  });

  it('formats a date for a datetime-local input in local time', () => {
    const date = new Date(2026, 10, 26, 7, 5);
    expect(toDateTimeInputValue(date)).toBe('2026-11-26T07:05');
  });
});

describe('location hints for photos without gps', () => {
  const now = new Date('2026-11-26T12:00:00Z').getTime();
  const here = { lat: 30.7, lng: 76.7 };

  it('needs no hint when the photo has a location', () => {
    expect(locationHintFor({ location: here, takenAt: null }, false, now)).toBeNull();
  });

  it('uses the phone position for a photo taken with the camera just now', () => {
    expect(locationHintFor({ location: null, takenAt: null }, true, now)).toBe('camera');
  });

  it('suggests the current position for a gallery photo from the last hour', () => {
    const takenAt = new Date(now - 20 * 60 * 1000);
    expect(locationHintFor({ location: null, takenAt }, false, now)).toBe('recent');
  });

  it('asks for a pin on the map for older photos or ones without a time', () => {
    const old = new Date(now - 3 * 60 * 60 * 1000);
    expect(locationHintFor({ location: null, takenAt: old }, false, now)).toBe('none');
    expect(locationHintFor({ location: null, takenAt: null }, false, now)).toBe('none');
  });
});
