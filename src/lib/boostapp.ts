// Client for BoostApp's (lee.co.il) REST API - see https://docs.lee.co.il/boostapp.
// Auth is two required headers (p-api-key, b-api-key); every response is
// { success, message, data }, and the HTTP status carries the real outcome.

interface BoostEnvelope<T> {
  success: boolean
  message: string
  data: T
}

function requireEnv(): { baseUrl: string; pApiKey: string; bApiKey: string } {
  const baseUrl = process.env.BOOSTAPP_API_URL || 'https://rest.lee.co.il'
  const pApiKey = process.env.BOOSTAPP_P_API_KEY
  const bApiKey = process.env.BOOSTAPP_B_API_KEY
  if (!pApiKey || !bApiKey) {
    throw new Error('חסרים משתני סביבה: BOOSTAPP_P_API_KEY / BOOSTAPP_B_API_KEY')
  }
  return { baseUrl, pApiKey, bApiKey }
}

async function boostFetch<T>(path: string): Promise<T> {
  const { baseUrl, pApiKey, bApiKey } = requireEnv()
  const headers = { 'p-api-key': pApiKey, 'b-api-key': bApiKey }

  let res = await fetch(`${baseUrl}${path}`, { headers })
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('Retry-After')) || 5
    await new Promise((r) => setTimeout(r, retryAfter * 1000))
    res = await fetch(`${baseUrl}${path}`, { headers })
  }
  if (!res.ok) {
    throw new Error(`BoostApp החזיר ${res.status} עבור ${path}`)
  }
  const body: BoostEnvelope<T> = await res.json()
  if (!body.success) {
    throw new Error(body.message || 'BoostApp request failed')
  }
  return body.data
}

interface BoostCustomer {
  clientInformation: { id: number; name: string; phone: string | null; status: string }
}

export async function findCustomerByPhone(
  phone: string
): Promise<{ id: number; name: string } | null> {
  const data = await boostFetch<{ customers: BoostCustomer[] }>(
    `/api/customers?status=all&phone=${encodeURIComponent(phone)}`
  )
  const first = data.customers[0]
  if (!first) return null
  return { id: first.clientInformation.id, name: first.clientInformation.name }
}

export async function hasActiveSubscription(customerId: number): Promise<boolean> {
  const data = await boostFetch<{ subscriptions: unknown[] }>(
    `/api/customers/${customerId}/subscriptions?status=active`
  )
  return data.subscriptions.length > 0
}

export interface BoostSubscriptionRaw {
  customerId: number
  customerName: string
  type?: string
  status?: string
  customerStatus?: string
  recurringOrderId: number | null
  startDate: string | null
}

// Fetches every page of /api/subscriptions for a given (already-encoded)
// query string, with no interpretation of the rows - shared by the real
// sync logic and by the debug route so pagination lives in one place.
export async function listSubscriptionsRaw(queryParams: string): Promise<BoostSubscriptionRaw[]> {
  const rows: BoostSubscriptionRaw[] = []
  let page = 1
  for (;;) {
    const data = await boostFetch<{
      meta: { totalPages: number }
      subscriptions: BoostSubscriptionRaw[]
    }>(`/api/subscriptions?${queryParams}&limit=100&page=${page}`)
    rows.push(...data.subscriptions)
    if (page >= data.meta.totalPages) break
    page++
  }
  return rows
}

// Every customer currently holding an active, truly-billing recurring
// subscription (חיוב מתחדש / הוראת קבע) - business-wide.
// status=active alone isn't enough: it also includes subscriptions that
// haven't started yet (startDate in the future/unset) and ones with no
// recorded link to an actual recurring order (recurringOrderId null) -
// both inflate the count without being a real, currently-charging standing
// order, so they're excluded here.
export async function listActiveRecurringCustomerIds(): Promise<Set<number>> {
  const rows = await listSubscriptionsRaw('status=active&type=recurring&customerStatus=active')
  const ids = new Set<number>()
  const now = new Date()
  for (const s of rows) {
    if (!s.recurringOrderId) continue
    if (!s.startDate || new Date(s.startDate) > now) continue
    ids.add(s.customerId)
  }
  return ids
}

// Diagnostic only: fetches every page of an arbitrary BoostApp list
// endpoint whose exact response shape isn't known/documented (e.g.
// /api/recurring-payments), with no assumptions about field names beyond
// the standard { meta: { totalPages } } pagination envelope - the caller
// inspects the raw pages to discover the real shape.
export async function listRawPagesForDebug(
  path: string,
  maxPages = 50
): Promise<Record<string, unknown>[]> {
  const pages: Record<string, unknown>[] = []
  let page = 1
  for (;;) {
    const sep = path.includes('?') ? '&' : '?'
    const data = await boostFetch<Record<string, unknown>>(`${path}${sep}limit=100&page=${page}`)
    pages.push(data)
    const meta = data.meta as Record<string, unknown> | undefined
    const totalPages = typeof meta?.totalPages === 'number' ? (meta.totalPages as number) : 1
    if (page >= totalPages || page >= maxPages) break
    page++
  }
  return pages
}

// Every active customer's id/name/phone, business-wide - paginated at
// 300/page (the fixed page size on this endpoint).
export async function listActiveCustomers(): Promise<
  Map<number, { name: string; phone: string | null }>
> {
  const customers = new Map<number, { name: string; phone: string | null }>()
  let page = 1
  for (;;) {
    const data = await boostFetch<{ meta: { totalPages: number }; customers: BoostCustomer[] }>(
      `/api/customers?status=active&page=${page}`
    )
    for (const c of data.customers) {
      customers.set(c.clientInformation.id, {
        name: c.clientInformation.name,
        phone: c.clientInformation.phone,
      })
    }
    if (page >= data.meta.totalPages) break
    page++
  }
  return customers
}
