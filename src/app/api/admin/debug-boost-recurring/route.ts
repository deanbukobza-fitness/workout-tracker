import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { listSubscriptionsRaw, type BoostSubscriptionRaw } from '@/lib/boostapp'

// Temporary diagnostic route: reports exactly what BoostApp's
// /api/subscriptions endpoint returns for our "active recurring" import
// filter vs. an unfiltered-by-type baseline, to find why the import counts
// ~600+ customers against the business's ~450 real active standing orders.
// Read-only - no DB writes. Remove once the real fix ships.

function breakdownBy(rows: BoostSubscriptionRaw[], key: keyof BoostSubscriptionRaw) {
  const counts: Record<string, number> = {}
  for (const r of rows) {
    const v = String(r[key] ?? 'null')
    counts[v] = (counts[v] || 0) + 1
  }
  return counts
}

export async function GET() {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const [filtered, baseline] = await Promise.all([
      listSubscriptionsRaw('status=active&type=recurring&customerStatus=active'),
      listSubscriptionsRaw('status=active'),
    ])

    const now = new Date()
    const filteredUniqueCustomers = new Set(filtered.map((r) => r.customerId))
    const baselineRecurringOnly = baseline.filter((r) => r.type === 'recurring')
    const baselineRecurringUniqueCustomers = new Set(baselineRecurringOnly.map((r) => r.customerId))

    const nonRecurringTypeRows = filtered.filter((r) => r.type !== 'recurring')
    const sampleNonRecurringRowsInFilteredQuery = nonRecurringTypeRows.slice(0, 15).map((r) => ({
      customerId: r.customerId,
      customerName: r.customerName,
      type: r.type,
      status: r.status,
      recurringOrderId: r.recurringOrderId,
      startDate: r.startDate,
    }))

    return NextResponse.json({
      filteredQuery: 'status=active&type=recurring&customerStatus=active',
      filtered: {
        totalRows: filtered.length,
        uniqueCustomers: filteredUniqueCustomers.size,
        typeBreakdown: breakdownBy(filtered, 'type'),
        statusBreakdown: breakdownBy(filtered, 'status'),
        customerStatusBreakdown: breakdownBy(filtered, 'customerStatus'),
        missingRecurringOrderId: filtered.filter((r) => !r.recurringOrderId).length,
        futureOrMissingStartDate: filtered.filter(
          (r) => !r.startDate || new Date(r.startDate) > now
        ).length,
      },
      baselineQuery: 'status=active (no type filter)',
      baseline: {
        totalRows: baseline.length,
        typeBreakdown: breakdownBy(baseline, 'type'),
        recurringOnlyUniqueCustomers: baselineRecurringUniqueCustomers.size,
      },
      sampleNonRecurringRowsInFilteredQuery,
    })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
