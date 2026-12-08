import { prisma } from '@/lib/prisma'
import { findCustomerByPhone, hasActiveSubscription } from '@/lib/boostapp'

const DELAY_BETWEEN_ATHLETES_MS = 300

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export interface BoostSyncResult {
  checked: number
  matched: number
  failed: number
  // Not reached before the time limit - checked first next run
  remaining: number
}

// For every athlete with a phone on file: resolve her BoostApp customer id
// (once, then cached) and refresh whether she currently has an active
// subscription - the "מנוי" label in the admin. Sequential with a small
// delay between athletes - friendly to BoostApp's rate limit; one athlete's
// failure doesn't stop the rest. Who is shown or hidden is decided by
// src/lib/sync-boost-people.ts (BoostApp customer status), not here.
//
// Bounded by timeLimitMs (two BoostApp calls per athlete don't all fit in
// one serverless run): the least recently checked go first, so the rest
// are picked up by the next run.
export async function runBoostSync({
  timeLimitMs = 240_000,
}: { timeLimitMs?: number } = {}): Promise<BoostSyncResult> {
  const deadline = Date.now() + timeLimitMs
  const athletes = await prisma.user.findMany({
    where: { role: 'ATHLETE', isActive: true, phone: { not: null } },
    select: {
      id: true,
      phone: true,
      boostCustomerId: true,
    },
    orderBy: { boostSubscriptionCheckedAt: { sort: 'asc', nulls: 'first' } },
  })

  let matched = 0
  let failed = 0

  let checked = 0
  for (const athlete of athletes) {
    if (Date.now() > deadline) break
    checked++
    try {
      let customerId = athlete.boostCustomerId
      if (!customerId) {
        const found = await findCustomerByPhone(athlete.phone!)
        customerId = found?.id ?? null
        if (customerId) {
          await prisma.user.update({ where: { id: athlete.id }, data: { boostCustomerId: customerId } })
        }
      }

      if (customerId) {
        const active = await hasActiveSubscription(customerId)
        await prisma.user.update({
          where: { id: athlete.id },
          data: { boostSubscriptionActive: active, boostSubscriptionCheckedAt: new Date() },
        })
        matched++
      } else {
        await prisma.user.update({
          where: { id: athlete.id },
          data: { boostSubscriptionActive: null, boostSubscriptionCheckedAt: new Date() },
        })
      }
    } catch {
      failed++
    }
    await sleep(DELAY_BETWEEN_ATHLETES_MS)
  }

  return { checked, matched, failed, remaining: athletes.length - checked }
}
