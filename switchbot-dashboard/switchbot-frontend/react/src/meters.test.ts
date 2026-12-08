import { describe, expect, it } from 'vitest'
import { formatTimestamp, isStaleMeter } from './meters'
import type { TimeScale } from './types'

describe('isStaleMeter', () => {
  const now = Date.parse('2026-03-10T12:00:00Z')

  it.each([
    ['a recent update', '2026-03-10T11:00:00Z', false],
    ['one millisecond under seven days', '2026-03-03T12:00:00.001Z', false],
    ['exactly seven days', '2026-03-03T12:00:00Z', true],
    ['over seven days', '2026-03-02T12:00:00Z', true],
    ['no reading', null, true],
    ['an invalid timestamp', 'not a date', true],
  ])('handles %s', (_description, lastUpdated, expected) => {
    expect(isStaleMeter({ last_updated: lastUpdated }, now)).toBe(expected)
  })
})

describe('formatTimestamp', () => {
  const timestamp = new Date(2026, 2, 3, 4, 5).toISOString()

  it.each<[TimeScale, string]>([
    ['hour', '04:05'],
    ['day', '04:05'],
    ['week', 'Tue 04'],
    ['month', 'Mar 3'],
    ['year', 'Mar 3'],
  ])('formats a %s label in local time', (timeScale, expected) => {
    expect(formatTimestamp(timestamp, timeScale)).toBe(expected)
  })

  it('returns an empty label for an invalid timestamp', () => {
    expect(formatTimestamp('not a date', 'day')).toBe('')
  })
})
