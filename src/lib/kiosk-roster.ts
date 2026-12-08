import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
  getClassParticipants,
  isCancelledStatus,
  type BoostClassParticipant,
} from '@/lib/boostapp'

const CACHE_TTL_MS = 60_000

let cache: { classId: number; computedAt: number; roster: Set<string> } | null = null

export interface Candidate {
  id: string
  name: string
  isActive: boolean
  phone: string | null
  boostCustomerId: number | null
}

export type RosterMatch =
  | { kind: 'active'; id: string; linkCustomerId: boolean }
  | { kind: 'unhide'; id: string }
  | { kind: 'create' }
  | { kind: 'skip' }

// Pure decision for one booked participant (see getLiveClassRoster): match
// by customer id, then phone, then - for an account never linked to BoostApp
// - exact name; prefer an active account over a hidden one
export function matchParticipant(
  p: Pick<BoostClassParticipant, 'customerId' | 'name'>,
  phone: string | null,
  candidates: Candidate[]
): RosterMatch {
  const name = p.name?.trim() ?? ''
  const byId = candidates.filter((c) => c.boostCustomerId === p.customerId)
  const byPhone = phone
    ? candidates.filter((c) => c.phone === phone && (c.boostCustomerId === null || c.boostCustomerId === p.customerId))
    : []
  const byName = name
    ? candidates.filter((c) => c.boostCustomerId === null && c.name.trim() === name)
    : []
  const matches = [...byId, ...byPhone, ...byName]

  const active = matches.find((c) => c.isActive)
  if (active) {
    return { kind: 'active', id: active.id, linkCustomerId: byId.length === 0 && active.boostCustomerId === null }
  }
  if (matches[0]) return { kind: 'unhide', id: matches[0].id }
  return name ? { kind: 'create' } : { kind: 'skip' }
}

// Which athletes (User.id) are actually booked into today's live class
// occurrence (classId, from getLiveClasses()) - built from
// GET /api/classes/{id}'s real participants list, matched to our own User
// rows by boostCustomerId (primary) or normalized phone (fallback, for an
// athlete not yet linked to a Boost customer id; exact name as a last
// resort for an account never linked to BoostApp). Cached briefly so
// repeated kiosk page loads during the same class don't repeat the lookup.
//
// Everyone booked into the class gets a place on the kiosk:
// - not in our system yet (a punch card, a new or trial customer - the bulk
//   import only covers standing orders): her account is created here, the
//   same passwordless row the import creates, which she can claim later
// - hidden (e.g. auto-hidden by the nightly sync): she's training right
//   now, so she's shown again - unless an active account already matches
//   her (then the hidden one is a leftover duplicate and stays hidden)
export async function getLiveClassRoster(classId: number): Promise<Set<string>> {
  if (cache && cache.classId === classId && Date.now() - cache.computedAt < CACHE_TTL_MS) {
    return cache.roster
  }

  const participants = (await getClassParticipants(classId)).filter(
    (p) => !isCancelledStatus(p.statusId)
  )
  const phoneOf = (p: BoostClassParticipant) => (p.phone ? normalizePhone(p.phone) : null)
  const customerIds = participants.map((p) => p.customerId)
  const phones = participants.map(phoneOf).filter((p): p is string => !!p)
  const names = participants.map((p) => p.name?.trim()).filter((n): n is string => !!n)

  const candidates: Candidate[] = await prisma.user.findMany({
    where: {
      role: 'ATHLETE',
      OR: [
        { boostCustomerId: { in: customerIds } },
        { phone: { in: phones } },
        { boostCustomerId: null, name: { in: names } },
      ],
    },
    select: { id: true, name: true, isActive: true, phone: true, boostCustomerId: true },
  })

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

  cache = { classId, computedAt: Date.now(), roster }
  return roster
}

async function resolveParticipant(
  p: BoostClassParticipant,
  phone: string | null,
  candidates: Candidate[]
): Promise<string | null> {
  const match = matchParticipant(p, phone, candidates)
  const self = (id: string) => candidates.find((c) => c.id === id)!

  switch (match.kind) {
    case 'active':
      if (match.linkCustomerId) {
        // Link her for next time (matched by phone/name, customer id never resolved)
        await prisma.user
          .update({ where: { id: match.id }, data: { boostCustomerId: p.customerId } })
          .then(() => (self(match.id).boostCustomerId = p.customerId))
          .catch(() => {})
      }
      return match.id
    case 'unhide':
      await prisma.user.update({
        where: { id: match.id },
        data: { isActive: true, boostInactiveSince: null },
      })
      self(match.id).isActive = true
      return match.id
    case 'skip':
      return null
    case 'create':
      try {
        const created = await prisma.user.create({
          data: { name: p.name.trim(), phone, role: 'ATHLETE', boostCustomerId: p.customerId },
          select: { id: true, name: true },
        })
        candidates.push({ ...created, isActive: true, phone, boostCustomerId: p.customerId })
        return created.id
      } catch {
        // Created a moment ago by a parallel request (another device)
        const existing = await prisma.user.findUnique({
          where: { boostCustomerId: p.customerId },
          select: { id: true },
        })
        return existing?.id ?? null
      }
  }
}
