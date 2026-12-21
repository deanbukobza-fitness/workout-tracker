import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { normalizePhone, phoneVariants } from '@/lib/phone-utils'
import { boostFetch } from '@/lib/boostapp'
import { getQrAccess } from '@/lib/qr-access'

// Diagnostic: why a phone number isn't found by the phone entrance
// (/q/studio). Shows our accounts with that number and what BoostApp returns
// for it - as a customer and as a lead, in each phone format - and whether
// this browser holds a pass. Read-only, admin only.
export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const raw = req.nextUrl.searchParams.get('phone') ?? ''
  const normalized = normalizePhone(raw)
  const variants = phoneVariants(raw)

  const ourAccounts = normalized
    ? await prisma.user.findMany({
        where: { OR: variants.map((phone) => ({ phone })) },
        select: { id: true, name: true, role: true, isActive: true, phone: true, boostCustomerId: true },
      })
    : []

  const lookup = async (path: string) => {
    try {
      const data = await boostFetch<Record<string, unknown>>(path)
      const list = (data.customers ?? data.leads ?? []) as Record<string, unknown>[]
      return {
        count: list.length,
        first: list.slice(0, 3).map((item) => {
          const info = (item.clientInformation ?? item) as Record<string, unknown>
          return {
            id: info.id ?? null,
            leadId: info.leadId ?? null,
            clientId: info.clientId ?? null,
            name: info.name ?? null,
            phone: info.phone ?? null,
            status: info.status ?? null,
          }
        }),
        topLevelKeys: Object.keys(data),
      }
    } catch (err) {
      return { error: (err as Error).message }
    }
  }

  const boost: Record<string, unknown> = {}
  for (const v of variants) {
    const q = encodeURIComponent(v)
    boost[v] = {
      customers: await lookup(`/api/customers?status=all&phone=${q}`),
      openLeads: await lookup(`/api/leads?phone=${q}&status=lead`),
      leadsAnyStatus: await lookup(`/api/leads?phone=${q}`),
    }
  }

  const access = await getQrAccess()
  return NextResponse.json({
    input: raw,
    normalized,
    variants,
    ourAccounts,
    boost,
    thisBrowserPass: access ? { testPass: access.classIds.length === 0, classIds: access.classIds } : null,
  })
}
