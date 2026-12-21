// Client for BoostApp's (lee.co.il) REST API - see https://docs.lee.co.il/boostapp.
// Auth is two required headers (p-api-key, b-api-key); every response is
// { success, message, data }, and the HTTP status carries the real outcome.

import { phoneVariants } from '@/lib/phone-utils'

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

export async function boostFetch<T>(path: string): Promise<T> {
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

// A customer (active or archived - never a lead) by phone, trying the
// number's common forms in case one isn't matched
export async function findCustomerByPhone(
  phone: string
): Promise<{ id: number; name: string } | null> {
  for (const variant of phoneVariants(phone)) {
    const data = await boostFetch<{ customers: BoostCustomer[] }>(
      `/api/customers?status=all&phone=${encodeURIComponent(variant)}`
    )
    const first = data.customers?.[0]
    if (first) return { id: first.clientInformation.id, name: first.clientInformation.name }
  }
  return null
}

export async function hasActiveSubscription(customerId: number): Promise<boolean> {
  const data = await boostFetch<{ subscriptions: unknown[] }>(
    `/api/customers/${customerId}/subscriptions?status=active`
  )
  return data.subscriptions.length > 0
}

interface BoostRecurringPayment {
  clientId: number
  clientName: string
  status: string
  cancelDate: string | null
}

// Every customer currently holding an active, truly-billing standing order
// (הוראת קבע) - business-wide. Confirmed against live data: this endpoint's
// own meta.totalRecurring already matches the business's real active-order
// count, unlike /api/subscriptions?type=recurring, which also includes
// subscriptions whose recurring order was already stopped/cancelled, bad
// end dates, and separate one-off payments - inflating the count well past
// the real number. status/cancelDate are still checked defensively in case
// a non-active row ever appears.
export async function listActiveRecurringCustomerIds(): Promise<Set<number>> {
  const ids = new Set<number>()
  let page = 1
  for (;;) {
    const data = await boostFetch<{
      meta: { totalPages: number }
      recurringPayments: BoostRecurringPayment[]
    }>(`/api/recurring-payments?page=${page}`)
    for (const r of data.recurringPayments) {
      if (r.status === 'active' && !r.cancelDate) ids.add(r.clientId)
    }
    if (page >= data.meta.totalPages) break
    page++
  }
  return ids
}

export interface BoostClass {
  id: number
  name: string
  startTime: string
  endTime: string
  coach?: { id: number; name: string } | null
  section?: { id: number; name: string } | null
  remainingSpots?: number
  isCancelled?: boolean
}

// "Now" in the studio's own timezone, as a {date, time} pair matching the
// YYYY-MM-DD / HH:mm shapes /api/classes uses - BoostApp documents all its
// class dates/times as Asia/Jerusalem regardless of where this runs.
export function jerusalemNow(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date())
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  const hour = map.hour === '24' ? '00' : map.hour
  return { date: `${map.year}-${map.month}-${map.day}`, time: `${hour}:${map.minute}` }
}

// The studio's class(es) happening right now - from their start time, so
// the kiosk only ever lists who is in the class under way - filtered to
// strength-training
// ones only. Class type isn't reliably given by name or serviceId - it's
// the room/section a class is held in (section.name, e.g. "סטודיו כוח")
// that distinguishes it from Pilates etc. BOOSTAPP_STRENGTH_CLASS_NAMES
// (comma-separated substrings matched against section.name) overrides the
// default of "כוח" if ever needed. Label/context only - /api/classes
// carries no participant data; see getClassParticipants for that.
export async function getLiveClasses(): Promise<BoostClass[]> {
  const { date, time } = jerusalemNow()
  return (await listStrengthClasses(date)).filter((c) => isLiveAt(c, time))
}

// Every strength class on a date (YYYY-MM-DD, Jerusalem), cancelled ones
// left out, earliest first
export async function listStrengthClasses(date: string): Promise<BoostClass[]> {
  const data = await boostFetch<{
    days: { classes: ({ class: BoostClass } | BoostClass)[] }[]
  }>(`/api/classes?from=${date}&to=${date}`)
  const allClasses = data.days.flatMap((d) => d.classes.map((c) => ('class' in c ? c.class : c)))

  const strengthSectionNames = (process.env.BOOSTAPP_STRENGTH_CLASS_NAMES || 'כוח')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return allClasses
    .filter((c) => !c.isCancelled && strengthSectionNames.some((n) => c.section?.name?.includes(n)))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
}

// Phones open this many minutes before a class starts, for athletes who
// arrive early (the kiosk lists a class's names only once it has started)
export const EARLY_MINUTES = 15
// Phones keep working this long after a class ends, to log what's left
export const OPEN_AFTER_MINUTES = 60

// Whether a class is open for phones at `time` (HH:mm): from EARLY_MINUTES
// before it starts until OPEN_AFTER_MINUTES after it ends
export function isOpenAt(c: { startTime: string; endTime: string }, time: string): boolean {
  const now = toMinutes(time)
  return toMinutes(c.startTime) - EARLY_MINUTES <= now && now <= toMinutes(c.endTime) + OPEN_AFTER_MINUTES
}

// Today's strength classes open for phones right now
export async function getOpenClasses(): Promise<BoostClass[]> {
  const { date, time } = jerusalemNow()
  return (await listStrengthClasses(date)).filter((c) => isOpenAt(c, time))
}

// Minutes from `time` (HH:mm) until a class's end - negative once it's over
export function minutesUntilEnd(c: { endTime: string }, time: string): number {
  return toMinutes(c.endTime) - toMinutes(time)
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// Whether a class (HH:mm start/end, same day) is under way at `time`
// (HH:mm) - the kiosk's names follow this: the next class's names appear
// only once it starts, never mixed into the one still going
export function isLiveAt(c: { startTime: string; endTime: string }, time: string): boolean {
  const now = toMinutes(time)
  return toMinutes(c.startTime) <= now && now <= toMinutes(c.endTime)
}

export interface BoostClassParticipant {
  name: string
  phone: string | null
  customerId: number
  status: string
  statusId: number
  bookedAt: string | null
  bookedVia: string | null
  attended: boolean | null
  isTrial: boolean
  isRecurring: boolean
  paymentMethod?: { subscriptionName?: string | null } | null
}

// A single class occurrence's real attendee list. participants/waitlist
// sit at the response's top level (meta, date, class, registrationPolicy,
// participants, waitlist) - not nested under `class`.
export async function getClassParticipants(classId: number): Promise<BoostClassParticipant[]> {
  const data = await boostFetch<{
    participants: BoostClassParticipant[]
    waitlist?: BoostClassParticipant[]
  }>(`/api/classes/${classId}`)
  return data.participants ?? []
}

// Booking statusId values that mean "not actually attending" (cancelled,
// no-show, etc.) - excluded when building a live roster.
const CANCELLED_STATUS_IDS = new Set([3, 4, 5, 7, 13, 14, 18, 19, 20, 27])

export function isCancelledStatus(statusId: number): boolean {
  return CANCELLED_STATUS_IDS.has(statusId)
}

export interface BoostPerson {
  customerId: number
  name: string
  phone: string | null
}

export interface BoostCustomerRow extends BoostPerson {
  status: 'active' | 'archived'
}

// Customers business-wide, with their status - active ones by default
// ('all' adds archived) - paginated at 300/page (the fixed page size on
// this endpoint). Leads are never included here; see listOpenLeads.
export async function listCustomers(
  status: 'active' | 'all' = 'active',
  // YYYY-MM-DD: only customers created on or after it
  createdFrom?: string
): Promise<BoostCustomerRow[]> {
  const since = createdFrom ? `&createdFrom=${createdFrom}` : ''
  const rows: BoostCustomerRow[] = []
  let page = 1
  for (;;) {
    const data = await boostFetch<{ meta: { totalPages: number }; customers: BoostCustomer[] }>(
      `/api/customers?status=${status}${since}&page=${page}`
    )
    for (const c of data.customers) {
      const info = c.clientInformation
      rows.push({
        customerId: info.id,
        name: info.name,
        phone: info.phone,
        status: info.status === 'archived' ? 'archived' : 'active',
      })
    }
    if (page >= data.meta.totalPages || data.customers.length === 0) break
    page++
  }
  return rows
}

interface BoostLead {
  leadId: number
  // The same id the rest of the API (class participants included) calls customerId
  clientId: number
  name: string
  phone: string | null
}

const LEAD_WINDOW_DAYS = 364 // the endpoint refuses a window over 365 days

// A lead by phone (phone lookups skip the date window): open leads first,
// then any status, trying the number's common forms
export async function findLeadByPhone(phone: string): Promise<BoostPerson | null> {
  for (const status of ['&status=lead', '']) {
    for (const variant of phoneVariants(phone)) {
      const data = await boostFetch<{ leads: BoostLead[] }>(
        `/api/leads?phone=${encodeURIComponent(variant)}${status}`
      )
      const lead = data.leads?.find((l) => l.clientId)
      if (lead) return { customerId: lead.clientId, name: lead.name, phone: lead.phone }
    }
  }
  return null
}

// A Jerusalem calendar date (YYYY-MM-DD) `days` days ago
export function jerusalemDateDaysAgo(days: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(
    new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  )
}

// Leads still open (not converted, not archived) created in the last `days`
// days (at most a year) - 10/page, newest first.
export async function listOpenLeads({
  days = LEAD_WINDOW_DAYS,
}: { days?: number } = {}): Promise<BoostPerson[]> {
  const to = jerusalemDateDaysAgo(0)
  const from = jerusalemDateDaysAgo(Math.min(days, LEAD_WINDOW_DAYS))

  const leads: BoostPerson[] = []
  let page = 1
  for (;;) {
    const data = await boostFetch<{ meta: { totalPages: number }; leads: BoostLead[] }>(
      `/api/leads?status=lead&from=${from}&to=${to}&page=${page}`
    )
    for (const l of data.leads) {
      if (l.clientId) leads.push({ customerId: l.clientId, name: l.name, phone: l.phone })
    }
    if (page >= data.meta.totalPages || data.leads.length === 0) break
    page++
  }
  return leads
}
