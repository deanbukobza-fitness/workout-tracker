import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import { listActiveRecurringCustomerIds, listActiveCustomers } from '@/lib/boostapp'

export interface BoostImportResult {
  totalRecurring: number
  created: number
  alreadyLinked: number
  skippedNoPhone: number
}

// Pulls every BoostApp customer with an active recurring subscription
// (standing order) and pre-creates a passwordless, email-less athlete
// account for each one not already known to us - "ready-made accounts" she
// claims at /register with just her phone, email and a password (see
// registerAction in src/app/actions/auth.ts). An existing account (matched
// by boostCustomerId or phone) is linked/refreshed instead of duplicated.
export async function runBoostImport(): Promise<BoostImportResult> {
  const [recurringIds, customers] = await Promise.all([
    listActiveRecurringCustomerIds(),
    listActiveCustomers(),
  ])

  let created = 0
  let alreadyLinked = 0
  let skippedNoPhone = 0

  for (const customerId of recurringIds) {
    const customer = customers.get(customerId)
    if (!customer) {
      skippedNoPhone++
      continue
    }
    const phone = customer.phone ? normalizePhone(customer.phone) : null
    if (!phone) {
      skippedNoPhone++
      continue
    }

    const existingByBoostId = await prisma.user.findUnique({ where: { boostCustomerId: customerId } })
    if (existingByBoostId) {
      await prisma.user.update({
        where: { id: existingByBoostId.id },
        data: { boostSubscriptionActive: true, boostSubscriptionCheckedAt: new Date() },
      })
      alreadyLinked++
      continue
    }

    const existingByPhone = await prisma.user.findFirst({ where: { phone } })
    if (existingByPhone) {
      await prisma.user.update({
        where: { id: existingByPhone.id },
        data: {
          boostCustomerId: customerId,
          boostSubscriptionActive: true,
          boostSubscriptionCheckedAt: new Date(),
        },
      })
      alreadyLinked++
      continue
    }

    await prisma.user.create({
      data: {
        name: customer.name,
        phone,
        role: 'ATHLETE',
        boostCustomerId: customerId,
        boostSubscriptionActive: true,
        boostSubscriptionCheckedAt: new Date(),
      },
    })
    created++
  }

  return { totalRecurring: recurringIds.size, created, alreadyLinked, skippedNoPhone }
}
