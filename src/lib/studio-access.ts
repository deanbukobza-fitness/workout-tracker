import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import {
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
    const athlete = await prisma.user.findFirst({
      where: { role: 'ATHLETE', isActive: true, phone },
      select: { id: true },
    })
    return athlete ? { athleteId: athlete.id, classes: [] } : null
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
