import { prisma } from '@/lib/prisma'
import { getCustomerClassesToday, isCancelledStatus } from '@/lib/boostapp'

const CACHE_TTL_MS = 60_000

let cache: { classId: number; computedAt: number; roster: Set<string> } | null = null

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let index = 0
  async function worker() {
    while (index < items.length) {
      const i = index++
      await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

// Which athletes (User.id) are actually booked into today's live class
// occurrence (classId, from getLiveClasses()) - built from BoostApp's
// documented per-customer GET /api/customers/{id}/classes, called once per
// athlete with a known boostCustomerId (bounded concurrency - this can be
// a few hundred athletes, sequential would be too slow). Cached briefly so
// repeated kiosk page loads during the same class don't re-fire a few
// hundred Boost calls every time.
export async function getLiveClassRoster(classId: number): Promise<Set<string>> {
  if (cache && cache.classId === classId && Date.now() - cache.computedAt < CACHE_TTL_MS) {
    return cache.roster
  }

  const athletes = await prisma.user.findMany({
    where: { role: 'ATHLETE', isActive: true, boostCustomerId: { not: null } },
    select: { id: true, boostCustomerId: true },
  })

  const roster = new Set<string>()
  await mapWithConcurrency(athletes, 20, async (athlete) => {
    try {
      const entries = await getCustomerClassesToday(athlete.boostCustomerId!)
      const onRoster = entries.some(
        (e) => e.classId === classId && !isCancelledStatus(e.statusId)
      )
      if (onRoster) roster.add(athlete.id)
    } catch {
      // one athlete's lookup failing shouldn't break the rest
    }
  })

  cache = { classId, computedAt: Date.now(), roster }
  return roster
}
