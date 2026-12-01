import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { listSubscriptionsRaw, listRawPagesForDebug, type BoostSubscriptionRaw } from '@/lib/boostapp'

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

// /api/recurring-payments' response shape isn't documented anywhere we can
// read, so find whichever top-level field on a page is the row array
// instead of guessing its name.
function findArrayField(
  obj: Record<string, unknown>
): { key: string; rows: Record<string, unknown>[] } | null {
  for (const [key, value] of Object.entries(obj)) {
    if (Array.isArray(value)) return { key, rows: value as Record<string, unknown>[] }
  }
  return null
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
      recurringPayments: await debugRecurringPayments(),
    })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}

// Exploratory - GET /api/recurring-payments' real shape isn't documented,
// so this reports whatever comes back rather than assuming field names.
// Wrapped separately so a wrong guess here doesn't take down the rest of
// the diagnostic (which already works via /api/subscriptions).
async function debugRecurringPayments() {
  try {
    const pages = await listRawPagesForDebug('/api/recurring-payments')
    const firstPage = pages[0] ?? {}
    const allRows: Record<string, unknown>[] = []
    let arrayFieldName: string | null = null
    for (const p of pages) {
      const found = findArrayField(p)
      if (found) {
        arrayFieldName = found.key
        allRows.push(...found.rows)
      }
    }
    const sampleRow = allRows[0] ?? null
    const clientIds = allRows
      .map((r) => r.clientId ?? r.customerId ?? r.client_id)
      .filter((v) => v !== undefined)
    return {
      pagesFetched: pages.length,
      arrayFieldName,
      totalRows: allRows.length,
      uniqueClientIds: new Set(clientIds).size,
      firstPageMeta: (firstPage as { meta?: unknown }).meta ?? null,
      sampleRowKeys: sampleRow ? Object.keys(sampleRow) : [],
      sampleRow,
    }
  } catch (err) {
    return { error: (err as Error).message }
  }
}
