import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
  getClassParticipants,
  isCancelledStatus,
  type BoostClassParticipant,
} from '@/lib/boostapp'
import { matchBoostPerson, type AthleteCandidate } from '@/lib/boost-matching'

const CACHE_TTL_MS = 60_000

// Per class - back-to-back classes can both be live (see EARLY_MINUTES)
const cache = new Map<number, { computedAt: number; roster: Set<string> }>()

// Which athletes (User.id) are actually booked into today's live class
// occurrence (classId, from getLiveClasses()) - built from
// GET /api/classes/{id}'s real participants list, matched to our own User
// rows (see matchBoostPerson). Cached briefly so repeated kiosk page loads
// during the same class don't repeat the lookup.
//
// Everyone booked into the class gets a place on the kiosk, even before
// the nightly sync (src/lib/sync-boost-people.ts) has seen her: a missing
// account is created here, and a hidden one is shown again - even one an
// admin hid, since she's training right now (an active account matching
// her still wins, so a hidden duplicate stays hidden).
export async function getLiveClassRoster(classId: number): Promise<Set<string>> {
  const cached = cache.get(classId)
  if (cached && Date.now() - cached.computedAt < CACHE_TTL_MS) return cached.roster

  const participants = (await getClassParticipants(classId)).filter(
    (p) => !isCancelledStatus(p.statusId)
  )
  const phoneOf = (p: BoostClassParticipant) => (p.phone ? normalizePhone(p.phone) : null)
  const customerIds = participants.map((p) => p.customerId)
  const phones = participants.map(phoneOf).filter((p): p is string => !!p)
  const names = participants.map((p) => p.name?.trim()).filter((n): n is string => !!n)

  const candidates: AthleteCandidate[] = (
    await prisma.user.findMany({
      where: {
        role: 'ATHLETE',
        OR: [
          { boostCustomerId: { in: customerIds } },
          { phone: { in: phones } },
          { boostCustomerId: null, phone: null, name: { in: names } },
        ],
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        autoHidden: true,
        passwordHash: true,
        phone: true,
        boostCustomerId: true,
      },
    })
  ).map(({ passwordHash, ...a }) => ({ ...a, claimed: !!passwordHash }))

  const roster = new Set<string>()
  for (const p of participants) {
    try {
      const id = await resolveParticipant(p, phoneOf(p), candidates)
      if (id) roster.add(id)
    } catch (err) {
      // One participant failing must not empty the whole roster
      console.error('[kiosk-roster] participant', p.customerId, err)
    }
  }

  cache.set(classId, { computedAt: Date.now(), roster })
  for (const [id, entry] of cache) {
    if (Date.now() - entry.computedAt > 60 * CACHE_TTL_MS) cache.delete(id)
  }
  return roster
}

async function resolveParticipant(
  p: BoostClassParticipant,
  phone: string | null,
  candidates: AthleteCandidate[]
): Promise<string | null> {
  const match = matchBoostPerson(p, phone, candidates)
  const self = (id: string) => candidates.find((c) => c.id === id)!

  switch (match.kind) {
    case 'active':
    case 'unhide':
    case 'hidden': {
      const c = self(match.id)
      if (match.linkCustomerId) {
        // Link her for next time (matched by phone/name, customer id not resolved yet)
        await prisma.user
          .update({ where: { id: c.id }, data: { boostCustomerId: p.customerId } })
          .then(() => (c.boostCustomerId = p.customerId))
          .catch(() => {})
      }
      if (match.kind !== 'active') {
        await prisma.user.update({
          where: { id: c.id },
          data: { isActive: true, autoHidden: false, boostInactiveSince: null },
        })
        c.isActive = true
        c.autoHidden = false
      }
      return c.id
    }
    case 'skip':
      return null
    case 'create':
      try {
        const created = await prisma.user.create({
          data: { name: p.name.trim(), phone, role: 'ATHLETE', boostCustomerId: p.customerId },
          select: { id: true, name: true },
        })
        candidates.push({
          ...created,
          isActive: true,
          autoHidden: false,
          claimed: false,
          phone,
          boostCustomerId: p.customerId,
        })
        return created.id
      } catch {
        // Created a moment ago by a parallel request (another device)
        const existing = await prisma.user.findUnique({
          where: { boostCustomerId: p.customerId },
          select: { id: true, isActive: true },
        })
        return existing?.isActive ? existing.id : null
      }
  }
}
