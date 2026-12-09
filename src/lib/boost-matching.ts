// Matching a BoostApp person (customer, lead or class participant) to our
// own athlete accounts - shared by the live class roster
// (src/lib/kiosk-roster.ts) and the full sync (src/lib/sync-boost-people.ts).
// Pure: no database access, so it can be tested on its own.

export interface AthleteCandidate {
  id: string
  name: string
  isActive: boolean
  // Hidden by the sync (not by an admin) - may come back on its own
  autoHidden: boolean
  // Has a password: claimed by the athlete herself
  claimed: boolean
  phone: string | null
  boostCustomerId: number | null
}

export type BoostMatch =
  // A visible account - link her customer id to it when it has none yet
  | { kind: 'active'; id: string; linkCustomerId: boolean }
  // Hidden automatically (autoHidden) - show it again
  | { kind: 'unhide'; id: string; linkCustomerId: boolean }
  // Hidden by an admin - the full sync leaves it hidden; the live class
  // roster shows it anyway (she's in class)
  | { kind: 'hidden'; id: string; linkCustomerId: boolean }
  | { kind: 'create' }
  | { kind: 'skip' }

// Every account that is this person: by customer id, then by phone (an
// account not linked to another customer), then - only for an account with
// neither phone nor customer id, i.e. added by hand without a phone - by
// exact name. Ordered best match first.
export function findMatches(
  person: { customerId: number; name: string },
  phone: string | null,
  candidates: AthleteCandidate[],
  { byName = true }: { byName?: boolean } = {}
): AthleteCandidate[] {
  const name = person.name?.trim() ?? ''
  const byId = candidates.filter((c) => c.boostCustomerId === person.customerId)
  const byPhone = phone
    ? candidates.filter((c) => c.phone === phone && c.boostCustomerId === null)
    : []
  const byExactName =
    byName && name
      ? candidates.filter(
          (c) => c.boostCustomerId === null && c.phone === null && c.name.trim() === name
        )
      : []
  return [...new Set([...byId, ...byPhone, ...byExactName])]
}

export function matchBoostPerson(
  person: { customerId: number; name: string },
  phone: string | null,
  candidates: AthleteCandidate[]
): BoostMatch {
  const matches = findMatches(person, phone, candidates)

  const idTaken = candidates.some((c) => c.boostCustomerId === person.customerId)
  const link = (c: AthleteCandidate) => c.boostCustomerId === null && !idTaken

  const active = matches.find((c) => c.isActive)
  if (active) return { kind: 'active', id: active.id, linkCustomerId: link(active) }
  const autoHidden = matches.find((c) => c.autoHidden)
  if (autoHidden) return { kind: 'unhide', id: autoHidden.id, linkCustomerId: link(autoHidden) }
  if (matches[0]) return { kind: 'hidden', id: matches[0].id, linkCustomerId: link(matches[0]) }
  return person.name?.trim() ? { kind: 'create' } : { kind: 'skip' }
}
