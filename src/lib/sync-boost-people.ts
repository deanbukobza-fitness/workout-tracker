import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
  listCustomers,
  listOpenLeads,
  type BoostCustomerRow,
  type BoostPerson,
} from '@/lib/boostapp'
import { findMatches, matchBoostPerson, type AthleteCandidate } from '@/lib/boost-matching'

const SAMPLE_SIZE = 15

export interface BoostPeoplePlan {
  creates: { name: string; phone: string | null; boostCustomerId: number }[]
  links: { id: string; boostCustomerId: number }[]
  unhides: { id: string; name: string }[]
  hides: { id: string; name: string }[]
  wanted: number
  activeCustomers: number
  leads: number
  keptManualHidden: number
}

// What the sync would change, decided in memory - no database access.
// Mirrors BoostApp: every active customer and open lead has a visible
// account (created, linked or - if the sync hid it - shown again; one an
// admin hid stays hidden), and an account whose customer was archived in
// BoostApp gets hidden - unless she already claimed it (hiding also blocks
// her login).
export function planBoostPeopleSync(
  athletes: AthleteCandidate[],
  customers: BoostCustomerRow[],
  leads: BoostPerson[]
): BoostPeoplePlan {
  // Worked on a copy, updated as it goes so later people see earlier
  // decisions (two customers sharing a phone don't both claim one account)
  const candidates = athletes.map((a) => ({ ...a }))
  const byId = new Map(candidates.map((c) => [c.id, c]))

  const activeCustomers = customers.filter((c) => c.status === 'active')
  const seen = new Set<number>()
  const wanted: BoostPerson[] = []
  for (const p of [...activeCustomers, ...leads]) {
    if (seen.has(p.customerId)) continue
    seen.add(p.customerId)
    wanted.push(p)
  }

  const plan: BoostPeoplePlan = {
    creates: [],
    links: [],
    unhides: [],
    hides: [],
    wanted: wanted.length,
    activeCustomers: activeCustomers.length,
    leads: leads.length,
    keptManualHidden: 0,
  }

  // Accounts that belong to someone wanted - never hidden below
  const ownedByWanted = new Set<string>()

  for (const p of wanted) {
    const phone = p.phone ? normalizePhone(p.phone) : null
    const match = matchBoostPerson(p, phone, candidates)
    if ('id' in match) ownedByWanted.add(match.id)
    switch (match.kind) {
      case 'active':
      case 'unhide': {
        const c = byId.get(match.id)!
        if (match.linkCustomerId) {
          plan.links.push({ id: c.id, boostCustomerId: p.customerId })
          c.boostCustomerId = p.customerId
        }
        if (match.kind === 'unhide') {
          plan.unhides.push({ id: c.id, name: c.name })
          c.isActive = true
          c.autoHidden = false
        }
        break
      }
      case 'hidden':
        plan.keptManualHidden++
        break
      case 'create': {
        const name = p.name.trim()
        plan.creates.push({ name, phone, boostCustomerId: p.customerId })
        candidates.push({
          id: `new:${p.customerId}`,
          name,
          isActive: true,
          autoHidden: false,
          claimed: false,
          phone,
          boostCustomerId: p.customerId,
        })
        break
      }
      case 'skip':
        break
    }
  }

  // Archived in BoostApp, and not also wanted under another record
  for (const p of customers) {
    if (p.status !== 'archived' || seen.has(p.customerId)) continue
    const phone = p.phone ? normalizePhone(p.phone) : null
    for (const c of findMatches(p, phone, candidates, { byName: false })) {
      if (!c.isActive || c.claimed || ownedByWanted.has(c.id) || c.id.startsWith('new:')) continue
      plan.hides.push({ id: c.id, name: c.name })
      c.isActive = false
      c.autoHidden = true
    }
  }

  return plan
}

export interface BoostPeopleSyncResult {
  dryRun: boolean
  activeCustomers: number
  leads: number
  created: number
  linked: number
  unhidden: number
  hidden: number
  keptManualHidden: number
  leadsError: string | null
  samples: { created: string[]; unhidden: string[]; hidden: string[] }
}

export async function runBoostPeopleSync({
  dryRun = false,
}: { dryRun?: boolean } = {}): Promise<BoostPeopleSyncResult> {
  let leadsError: string | null = null
  const [customers, leads, athletes] = await Promise.all([
    listCustomers(),
    // Customers still sync if leads can't be read (e.g. no API permission)
    listOpenLeads().catch((err: Error) => {
      leadsError = err.message
      return [] as BoostPerson[]
    }),
    prisma.user.findMany({
      where: { role: 'ATHLETE' },
      select: {
        id: true,
        name: true,
        isActive: true,
        autoHidden: true,
        passwordHash: true,
        phone: true,
        boostCustomerId: true,
      },
    }),
  ])

  const plan = planBoostPeopleSync(
    athletes.map(({ passwordHash, ...a }) => ({ ...a, claimed: !!passwordHash })),
    customers,
    leads
  )

  if (!dryRun) {
    if (plan.creates.length) {
      await prisma.user.createMany({
        data: plan.creates.map((c) => ({ ...c, role: 'ATHLETE' as const })),
        skipDuplicates: true,
      })
    }
    for (const l of plan.links) {
      await prisma.user.update({ where: { id: l.id }, data: { boostCustomerId: l.boostCustomerId } })
    }
    for (const u of plan.unhides) {
      await prisma.user.update({
        where: { id: u.id },
        data: { isActive: true, autoHidden: false, boostInactiveSince: null },
      })
    }
    for (const h of plan.hides) {
      await prisma.user.update({ where: { id: h.id }, data: { isActive: false, autoHidden: true } })
    }
  }

  const sample = (names: string[]) => names.slice(0, SAMPLE_SIZE)
  return {
    dryRun,
    activeCustomers: plan.activeCustomers,
    leads: plan.leads,
    created: plan.creates.length,
    linked: plan.links.length,
    unhidden: plan.unhides.length,
    hidden: plan.hides.length,
    keptManualHidden: plan.keptManualHidden,
    leadsError,
    samples: {
      created: sample(plan.creates.map((c) => c.name)),
      unhidden: sample(plan.unhides.map((u) => u.name)),
      hidden: sample(plan.hides.map((h) => h.name)),
    },
  }
}
