import { expect, it } from 'vitest'
import { DISPLAY_NAMES, getDisplayName } from './displayNames'

it('resolves the 23 legacy display aliases', () => {
  expect(Object.keys(DISPLAY_NAMES)).toHaveLength(23)
  expect(getDisplayName('Bedroom Meter')).toBe('第1蒸留塔 (T-101)')
  expect(getDisplayName('極道')).toBe('粉砕機 (G-1701)')
})

it('falls back to the original device name when there is no alias', () => {
  expect(getDisplayName('Unmapped Device')).toBe('Unmapped Device')
  expect(getDisplayName('constructor')).toBe('constructor')
})
