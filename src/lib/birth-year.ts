// Sign-up asks the year someone was born, not a full birthdate — a neutral age
// screen with one field instead of three. Age from a year alone is off by up to a
// year depending on whether the birthday has passed; good enough for the screen the
// law wants, not a precise calculation.

import { APP_NAME } from '@/lib/brand'

export const MIN_AGE = 13

export function cleanBirthYear(raw: string): string {
  return raw.normalize('NFKC').replace(/\D/g, '').slice(0, 4)
}

/** The one thing wrong with a birth year, as a sentence, or null when it passes. */
export function birthYearProblem(raw: string, now = new Date()): string | null {
  const clean = cleanBirthYear(raw)
  if (clean.length < 4) return 'Enter the year you were born.'
  const year = Number(clean)
  const thisYear = now.getFullYear()
  if (year > thisYear) return 'That year has not happened yet.'
  if (year < thisYear - 120) return 'Check the year you were born.'
  if (thisYear - year < MIN_AGE) return `You need to be at least ${MIN_AGE} to use ${APP_NAME}.`
  return null
}
