import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import { getClassParticipants, isCancelledStatus } from '@/lib/boostapp'

const CACHE_TTL_MS = 60_000

let cache: { classId: number; computedAt: number; roster: Set<string> } | null = null

// Which athletes (User.id) are actually booked into today's live class
// occurrence (classId, from getLiveClasses()) - built from
// GET /api/classes/{id}'s real participants list, matched to our own User
// rows by boostCustomerId (primary) or normalized phone (fallback, for an
// athlete not yet linked to a Boost customer id). Cached briefly so
// repeated kiosk page loads during the same class don't repeat the lookup.
export async function getLiveClassRoster(classId: number): Promise<Set<string>> {
  if (cache && cache.classId === classId && Date.now() - cache.computedAt < CACHE_TTL_MS) {
    return cache.roster
  }

  const participants = (await getClassParticipants(classId)).filter(
    (p) => !isCancelledStatus(p.statusId)
  )
  const customerIds = participants.map((p) => p.customerId)
  const phones = participants
    .map((p) => (p.phone ? normalizePhone(p.phone) : null))
    .filter((p): p is string => !!p)

  const athletes = await prisma.user.findMany({
    where: {
      role: 'ATHLETE',
      isActive: true,
      OR: [{ boostCustomerId: { in: customerIds } }, { phone: { in: phones } }],
    },
    select: { id: true },
  })

  const roster = new Set(athletes.map((a) => a.id))
  cache = { classId, computedAt: Date.now(), roster }
  return roster
}
