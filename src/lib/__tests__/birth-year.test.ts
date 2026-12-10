import { describe, expect, it } from 'vitest'
import { birthYearProblem, cleanBirthYear, MIN_AGE } from '@/lib/birth-year'

const NOW = new Date('2026-12-10')

describe('cleanBirthYear', () => {
  it('keeps the digits of a typed year', () => {
    expect(cleanBirthYear('1994')).toBe('1994')
  })
  it('drops anything that is not a digit', () => {
    expect(cleanBirthYear('19 94')).toBe('1994')
    expect(cleanBirthYear('born in 1994')).toBe('1994')
  })
  it('stops at four digits', () => {
    expect(cleanBirthYear('19945678')).toBe('1994')
  })
})

describe('birthYearProblem', () => {
  it('passes a year old enough', () => {
    expect(birthYearProblem('1994', NOW)).toBeNull()
    expect(birthYearProblem(String(NOW.getFullYear() - MIN_AGE), NOW)).toBeNull()
  })
  it('refuses a year that makes someone under the minimum age', () => {
    expect(birthYearProblem(String(NOW.getFullYear() - MIN_AGE + 1), NOW)).toMatch(String(MIN_AGE))
    expect(birthYearProblem(String(NOW.getFullYear()), NOW)).toMatch(String(MIN_AGE))
  })
  it('refuses an empty or short year', () => {
    expect(birthYearProblem('', NOW)).toMatch(/year/i)
    expect(birthYearProblem('94', NOW)).toMatch(/year/i)
  })
  it('refuses a year in the future', () => {
    expect(birthYearProblem(String(NOW.getFullYear() + 1), NOW)).toMatch(/happened/)
  })
  it('refuses an implausibly old year', () => {
    expect(birthYearProblem('1850', NOW)).toMatch(/check/i)
  })
})
