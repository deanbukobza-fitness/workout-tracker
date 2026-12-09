import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
  jerusalemDateDaysAgo,
  listCustomers,
  listOpenLeads,
  type BoostCustomerRow,
  type BoostPerson,
} from '@/lib/boostapp'
import { matchBoostPerson, type AthleteCandidate } from '@/lib/boost-matching'

const SAMPLE_SIZE = 15

export interface BoostPeoplePlan {
  creates: { name: string; phone: string | null; boostCustomerId: number }[]
  links: { id: string; boostCustomerId: number }[]
  unhides: { id: string; name: string }[]
  wanted: number
  activeCustomers: number
  leads: number
  keptManualHidden: number
}

// What the sync would change, decided in memory - no database access.
// Every active BoostApp customer and open lead gets an account (created,
// or linked to an existing one). The sync never hides anyone - only an
// admin does, and an account an admin hid stays hidden here (the live
// class roster still shows her if she's booked - see kiosk-roster.ts).
export function planBoostPeopleSync(
  athletes: AthleteCandidate[],
  customers: BoostCustomerRow[],
  leads: BoostPerson[]
): BoostPeoplePlan {
  // Worked on a copy, updated as it goes so later people see earlier
  // decisions (two customers sharing a phone don't both claim one account)
  const candidates = athletes.map((a) => ({ ...a }))
  const byId = new Map(candidates.map((c) => [c.id, c]))

  const activeCustomers = customers.filter((c) => c.status !== 'archived')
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
    wanted: wanted.length,
    activeCustomers: activeCustomers.length,
    leads: leads.length,
    keptManualHidden: 0,
  }

  for (const p of wanted) {
    const phone = p.phone ? normalizePhone(p.phone) : null
    const match = matchBoostPerson(p, phone, candidates)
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

  return plan
}

export interface BoostPeopleSyncResult {
  dryRun: boolean
  activeCustomers: number
  leads: number
  created: number
  linked: number
  unhidden: number
  keptManualHidden: number
  leadsError: string | null
  samples: { created: string[]; unhidden: string[] }
}

export interface BoostPeopleSyncOptions {
  // Preview only - nothing is written
  dryRun?: boolean
  // Only customers and leads created in the last `recentDays` days (the
  // quick in-day sync) instead of all of them (nightly / admin button)
  recentDays?: number
}

export async function runBoostPeopleSync({
  dryRun = false,
  recentDays,
}: BoostPeopleSyncOptions = {}): Promise<BoostPeopleSyncResult> {
  let leadsError: string | null = null
  const [customers, leads] = await Promise.all([
    recentDays ? listCustomers('active', jerusalemDateDaysAgo(recentDays)) : listCustomers(),
    // Customers still sync if leads can't be read (e.g. no API permission)
    listOpenLeads(recentDays ? { days: recentDays } : {}).catch((err: Error) => {
      leadsError = err.message
      return [] as BoostPerson[]
    }),
  ])

  // The whole athlete list, or - for a handful of new people - only the
  // accounts that could be them (same rules as findMatches)
  const people = [...customers, ...leads]
  const phones = people
    .map((p) => (p.phone ? normalizePhone(p.phone) : null))
    .filter((p): p is string => !!p)
  const athletes = await prisma.user.findMany({
    where: recentDays
      ? {
          role: 'ATHLETE',
          OR: [
            { boostCustomerId: { in: people.map((p) => p.customerId) } },
            { phone: { in: phones } },
            {
              boostCustomerId: null,
              phone: null,
              name: { in: people.map((p) => p.name?.trim()).filter(Boolean) },
            },
          ],
        }
      : { role: 'ATHLETE' },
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

  const plan = planBoostPeopleSync(
    athletes.map(({ passwordHash, ...a }) => ({ ...a, claimed: !!passwordHash })),
    customers,
    leads
  )

  if (!dryRun) await applyBoostPeoplePlan(plan)

  const sample = (names: string[]) => names.slice(0, SAMPLE_SIZE)
  return {
    dryRun,
    activeCustomers: plan.activeCustomers,
    leads: plan.leads,
    created: plan.creates.length,
    linked: plan.links.length,
    unhidden: plan.unhides.length,
    keptManualHidden: plan.keptManualHidden,
    leadsError,
    samples: {
      created: sample(plan.creates.map((c) => c.name)),
      unhidden: sample(plan.unhides.map((u) => u.name)),
    },
  }
}

async function applyBoostPeoplePlan(plan: BoostPeoplePlan) {
  if (plan.creates.length) {
    await prisma.user.createMany({
      data: plan.creates.map((c) => ({ ...c, role: 'ATHLETE' as const })),
      skipDuplicates: true,
    })
  }
  for (const l of plan.links) {
    await prisma.user
      .update({ where: { id: l.id }, data: { boostCustomerId: l.boostCustomerId } })
      // Linked a moment ago by the live roster - nothing to do
      .catch(() => {})
  }
  for (const u of plan.unhides) {
    await prisma.user.update({
      where: { id: u.id },
      data: { isActive: true, autoHidden: false, boostInactiveSince: null },
    })
  }
}

// ─── Sync status (shown in the admin) ───────────────────────────────────────

export type SyncKind = 'nightly' | 'recent' | 'manual'

// Runs a sync and records how it went, success or failure
export async function runAndRecord(
  kind: SyncKind,
  options: BoostPeopleSyncOptions = {}
): Promise<BoostPeopleSyncResult> {
  try {
    const result = await runBoostPeopleSync(options)
    await recordSync(kind, { ok: !result.leadsError, created: result.created, error: result.leadsError })
    return result
  } catch (err) {
    await recordSync(kind, { ok: false, created: 0, error: (err as Error).message }).catch(() => {})
    throw err
  }
}

async function recordSync(kind: SyncKind, r: { ok: boolean; created: number; error: string | null }) {
  const data = { lastRunAt: new Date(), ok: r.ok, created: r.created, error: r.error }
  await prisma.syncStatus.upsert({ where: { kind }, create: { kind, ...data }, update: data })
}

// ─── The quick in-day sync ──────────────────────────────────────────────────

export const RECENT_SYNC_EVERY_MS = 10 * 60 * 1000
const RECENT_DAYS = 2

// Whether a quick sync is due, given when the last one started
export function isRecentSyncDue(lastRunAt: Date | null, now = new Date()): boolean {
  return !lastRunAt || now.getTime() - lastRunAt.getTime() >= RECENT_SYNC_EVERY_MS
}

// Brings in customers and leads created in BoostApp in the last couple of
// days - called during classes (from the kiosk's minute-by-minute live
// check), at most every RECENT_SYNC_EVERY_MS. The slot is claimed in the
// database first, so parallel kiosks / server instances don't all run it.
export async function maybeRunRecentSync(): Promise<void> {
  const now = new Date()
  const cutoff = new Date(now.getTime() - RECENT_SYNC_EVERY_MS)
  const existing = await prisma.syncStatus.findUnique({ where: { kind: 'recent' } })
  if (!isRecentSyncDue(existing?.lastRunAt ?? null, now)) return

  if (existing) {
    const claimed = await prisma.syncStatus.updateMany({
      where: { kind: 'recent', lastRunAt: { lt: cutoff } },
      data: { lastRunAt: now },
    })
    if (claimed.count === 0) return // another instance took it
  } else {
    try {
      await prisma.syncStatus.create({ data: { kind: 'recent', lastRunAt: now, ok: true } })
    } catch {
      return // another instance took it
    }
  }

  await runAndRecord('recent', { recentDays: RECENT_DAYS }).catch((err) => {
    console.error('[recent-sync]', err)
  })
}
