// Ordering for athlete name lists shown to athletes (kiosk, phone picker).
// BoostApp customers and leads sometimes carry placeholder "names" - a phone
// number, emoji, a business blurb, a first name with a question mark. Those
// go to the bottom so the top of the list stays a tidy, professional A-Z.

const HEBREW_WORD = /^[א-ת][א-ת'׳"״-]*$/
const LATIN_WORD = /^[A-Za-z][A-Za-z'-]*$/

// A real first and last name: two or more words, each made of letters of one
// alphabet (Hebrew or Latin) - no digits, symbols or emoji
export function isTidyName(name: string): boolean {
  const words = name.trim().split(/\s+/)
  if (words.length < 2) return false
  return words.every((w) => HEBREW_WORD.test(w)) || words.every((w) => LATIN_WORD.test(w))
}

// Tidy names first (A-Z), then everything else (A-Z)
export function compareAthleteNames(a: string, b: string): number {
  const tidyA = isTidyName(a)
  const tidyB = isTidyName(b)
  if (tidyA !== tidyB) return tidyA ? -1 : 1
  return a.trim().localeCompare(b.trim(), 'he')
}
