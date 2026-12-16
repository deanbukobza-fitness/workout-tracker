import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import { jerusalemDayRange } from '@/lib/date-utils'
import {
  getClassParticipants,
  isCancelledStatus,
  type BoostClassParticipant,
} from '@/lib/boostapp'
import { findMatches, type AthleteCandidate } from '@/lib/boost-matching'
import { formatPerformanceWithTotal, setScore, type Equipment } from '@/lib/equipment'

// Who was in a class and what each of them logged that day - for the admin.
// Read-only: unlike the kiosk roster, nothing is created or un-hidden here.

export interface LoggedEntry {
  exerciseName: string
  performance: string
}

export interface ClassReportRow {
  name: string
  athleteId: string | null
  logged: LoggedEntry[]
}

export interface DaySession {
  userId: string
  exercise: { name: string; equipment: Equipment[]; bandAssists: boolean; compareByTotal: boolean }
  sets: { weight: number; reps: number; bands: string[]; equipment: Equipment | null }[]
}

// Pure: participants matched to accounts, with what each logged that day.
// Not-logged first (who to remind), then by name.
export function buildClassReport(
  participants: Pick<BoostClassParticipant, 'name' | 'phone' | 'customerId'>[],
  candidates: AthleteCandidate[],
  daySessions: DaySession[]
): ClassReportRow[] {
  const rows = participants.map((p) => {
    const phone = p.phone ? normalizePhone(p.phone) : null
    const matches = findMatches(p, phone, candidates)
    const athlete = matches.find((c) => c.isActive) ?? matches[0] ?? null
    const logged = athlete
      ? daySessions
          .filter((s) => s.userId === athlete.id && s.sets.length > 0)
          .map((s) => {
            const best = s.sets.reduce((a, b) => (setScore(s.exercise, b) > setScore(s.exercise, a) ? b : a))
            return { exerciseName: s.exercise.name, performance: formatPerformanceWithTotal(best) }
          })
      : []
    return { name: athlete?.name ?? p.name, athleteId: athlete?.id ?? null, logged }
  })
  return rows.sort(
    (a, b) =>
      Number(a.logged.length > 0) - Number(b.logged.length > 0) || a.name.localeCompare(b.name, 'he')
  )
}

// One class occurrence (classId from BoostApp, for that date) - live data
export async function getClassReport(classId: number, date: string): Promise<ClassReportRow[]> {
  const participants = (await getClassParticipants(classId)).filter(
    (p) => !isCancelledStatus(p.statusId)
  )
  const phones = participants
    .map((p) => (p.phone ? normalizePhone(p.phone) : null))
    .filter((p): p is string => !!p)

  const candidates: AthleteCandidate[] = (
    await prisma.user.findMany({
      where: {
        role: 'ATHLETE',
        OR: [
          { boostCustomerId: { in: participants.map((p) => p.customerId) } },
          { phone: { in: phones } },
          {
            boostCustomerId: null,
            phone: null,
            name: { in: participants.map((p) => p.name?.trim()).filter(Boolean) },
          },
        ],
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        autoHidden: true,
        passwordHash: true,
        phone: true,
        boostCustomerId: true,
      },
    })
  ).map(({ passwordHash, ...a }) => ({ ...a, claimed: !!passwordHash }))

  const { start, end } = jerusalemDayRange(date)
  const daySessions = await prisma.workoutSession.findMany({
    where: { userId: { in: candidates.map((c) => c.id) }, loggedAt: { gte: start, lt: end } },
    select: {
      userId: true,
      exercise: { select: { name: true, equipment: true, bandAssists: true, compareByTotal: true } },
      sets: { select: { weight: true, reps: true, bands: true, equipment: true } },
    },
  })

  return buildClassReport(participants, candidates, daySessions)
}
