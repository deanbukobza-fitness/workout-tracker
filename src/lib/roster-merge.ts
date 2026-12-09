export interface RosterResponse {
  athleteIds?: unknown
  athletes?: unknown
}

// Combines the rosters of every live class (back-to-back classes can both
// be live). null when none of them loaded - the picker then keeps whatever
// it showed before instead of dropping the filter.
export function mergeRosterResponses(
  responses: (RosterResponse | null)[]
): { ids: Set<string>; athletes: { id: string; name: string }[] } | null {
  const ok = responses.filter(
    (r): r is RosterResponse & { athleteIds: string[] } => !!r && Array.isArray(r.athleteIds)
  )
  if (ok.length === 0) return null
  const ids = new Set<string>(ok.flatMap((r) => r.athleteIds))
  const byId = new Map<string, { id: string; name: string }>()
  for (const r of ok) {
    if (!Array.isArray(r.athletes)) continue
    for (const a of r.athletes as { id: string; name: string }[]) byId.set(a.id, a)
  }
  return { ids, athletes: [...byId.values()] }
}
