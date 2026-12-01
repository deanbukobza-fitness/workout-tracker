import { prisma } from '@/lib/prisma'
import { findCustomerByPhone, hasActiveSubscription } from '@/lib/boostapp'

const DELAY_BETWEEN_ATHLETES_MS = 300
const GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export interface BoostSyncResult {
  checked: number
  matched: number
  failed: number
  hiddenAfterGrace: number
}

// For every athlete with a phone on file: resolve her BoostApp customer id
// (once, then cached) and refresh whether she currently has an active
// subscription. Sequential with a small delay between athletes - simple and
// friendly to BoostApp's rate limit for a studio-sized athlete list; one
// athlete's failure doesn't stop the rest.
//
// boostInactiveSince tracks when her subscription was first found inactive
// - starting the clock only once per cancellation, clearing it the moment
// she's active again. An athlete who still hasn't claimed her account (no
// passwordHash - see src/lib/import-boost-customers.ts) gets hidden
// (isActive: false) once that grace period passes 30 days, instead of
// instantly, so cancelling doesn't immediately cut off someone still
// training. A claimed account is never auto-hidden here - blocking login
// for a claimed, expired-grace account is a separate, not-yet-built stage.
export async function runBoostSync(): Promise<BoostSyncResult> {
  const athletes = await prisma.user.findMany({
    where: { role: 'ATHLETE', phone: { not: null } },
    select: {
      id: true,
      phone: true,
      boostCustomerId: true,
      boostInactiveSince: true,
      passwordHash: true,
    },
  })

  let matched = 0
  let failed = 0
  let hiddenAfterGrace = 0

  for (const athlete of athletes) {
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
        const inactiveSince = active ? null : (athlete.boostInactiveSince ?? new Date())

        await prisma.user.update({
          where: { id: athlete.id },
          data: {
            boostSubscriptionActive: active,
            boostSubscriptionCheckedAt: new Date(),
            boostInactiveSince: inactiveSince,
          },
        })
        matched++

        const pastGrace = !!inactiveSince && Date.now() - inactiveSince.getTime() > GRACE_PERIOD_MS
        if (pastGrace && !athlete.passwordHash) {
          await prisma.user.update({ where: { id: athlete.id }, data: { isActive: false } })
          hiddenAfterGrace++
        }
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

  return { checked: athletes.length, matched, failed, hiddenAfterGrace }
}
