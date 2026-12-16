import { describe, expect, it } from 'vitest';
import { getDisplayName, isStaleMeter } from './meters';

describe('isStaleMeter', () => {
  const now = Date.parse('2026-01-08T00:00:00Z');

  it('includes the seven-day boundary', () => {
    expect(isStaleMeter('2026-01-01T00:00:00.001Z', now)).toBe(false);
    expect(isStaleMeter('2026-01-01T00:00:00Z', now)).toBe(true);
    expect(isStaleMeter('2025-12-31T00:00:00Z', now)).toBe(true);
  });

  it('treats missing and invalid readings as stale', () => {
    expect(isStaleMeter(null, now)).toBe(true);
    expect(isStaleMeter('not a timestamp', now)).toBe(true);
  });
});

describe('getDisplayName', () => {
  it('maps known names and preserves unknown names', () => {
    expect(getDisplayName('Bedroom Meter')).toBe('第1蒸留塔 (T-101)');
    expect(getDisplayName('夢男')).toBe('熱交換器 (E-301)');
    expect(getDisplayName('New Meter')).toBe('New Meter');
    expect(getDisplayName('constructor')).toBe('constructor');
  });
});
