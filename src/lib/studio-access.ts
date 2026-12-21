import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
  findCustomerByPhone,
  findLeadByPhone,
  getClassParticipants,
  getOpenClasses,
  isCancelledStatus,
  jerusalemNow,
  minutesUntilEnd,
  type BoostClass,
  type BoostClassParticipant,
} from '@/lib/boostapp'
import { getLiveClassRoster } from '@/lib/kiosk-roster'
import { createClassToken } from '@/lib/qr-access'

// Who may log from her phone right now - see the overview in qr-access.ts.

// Pure: the booked participant with this phone number, any formatting
export function participantByPhone<P extends Pick<BoostClassParticipant, 'phone' | 'statusId'>>(
  participants: P[],
  phone: string
): P | null {
  return (
    participants.find(
      (p) => !isCancelledStatus(p.statusId) && !!p.phone && normalizePhone(p.phone) === phone
    ) ?? null
  )
}

// A pass for these classes, valid until an hour after the last one ends
export function passFor(classes: BoostClass[]): string {
  const { time } = jerusalemNow()
  const minutesLeft = Math.max(...classes.map((c) => minutesUntilEnd(c, time)))
  return createClassToken(
    classes.map((c) => c.id),
    minutesLeft
  )
}

// The open classes she is booked into (the kiosk's roster - which also
// creates her account if BoostApp knows her and we don't yet)
export async function classesBookedBy(athleteId: string): Promise<BoostClass[]> {
  const open = await getOpenClasses()
  const booked: BoostClass[] = []
  for (const c of open) {
    if ((await getLiveClassRoster(c.id)).has(athleteId)) booked.push(c)
  }
  return booked
}

// An athlete with this phone number - or, if we don't have her yet (a lead
// the sync hasn't brought in, an old lead), the BoostApp customer or lead
// with it, brought in the way the sync does. Used by the admin's test code.
export async function findOrBringInByPhone(phone: string): Promise<string | null> {
  // Visible accounts first; a hidden one with this number is shown again
  const existing = await prisma.user.findFirst({
    where: { role: 'ATHLETE', phone },
    select: { id: true, isActive: true },
    orderBy: { isActive: 'desc' },
  })
  if (existing) {
    if (!existing.isActive) {
      await prisma.user.update({ where: { id: existing.id }, data: { isActive: true, autoHidden: false } })
    }
    return existing.id
  }

  const customer = await findCustomerByPhone(phone)
  const person = customer
    ? { customerId: customer.id, name: customer.name }
    : await findLeadByPhone(phone)
  if (!person) return null

  const linked = await prisma.user.findUnique({
    where: { boostCustomerId: person.customerId },
    select: { id: true, role: true },
  })
  if (linked) {
    if (linked.role !== 'ATHLETE') return null
    await prisma.user.update({ where: { id: linked.id }, data: { isActive: true, autoHidden: false } })
    return linked.id
  }
  const created = await prisma.user.create({
    data: { name: person.name.trim() || phone, phone, role: 'ATHLETE', boostCustomerId: person.customerId },
    select: { id: true },
  })
  return created.id
}

// First scan: find her by the phone number she typed. Only someone booked
// into an open class is found (`testMode`: anyone with that number - for the
// admin's test code, outside classes).
export async function identifyByPhone(
  rawPhone: string,
  testMode: boolean
): Promise<{ athleteId: string; classes: BoostClass[] } | null> {
  const phone = normalizePhone(rawPhone)
  if (!phone) return null

  if (testMode) {
    const athleteId = await findOrBringInByPhone(phone)
    return athleteId ? { athleteId, classes: [] } : null
  }

  for (const c of await getOpenClasses()) {
    const participant = participantByPhone(await getClassParticipants(c.id), phone)
    if (!participant) continue
    // Makes sure her account exists and is linked, as on the kiosk
    const roster = await getLiveClassRoster(c.id)
    const athlete = await prisma.user.findFirst({
      where: {
        role: 'ATHLETE',
        isActive: true,
        id: { in: [...roster] },
        OR: [{ boostCustomerId: participant.customerId }, { phone }],
      },
      select: { id: true },
    })
    if (!athlete) continue
    const booked = await classesBookedBy(athlete.id)
    return { athleteId: athlete.id, classes: booked.length > 0 ? booked : [c] }
  }
  return null
}
