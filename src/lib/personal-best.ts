import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'

export interface PersonalBest {
  weight: number
  reps: number
  date: string
}

// An athlete's best previous set in an exercise - the set with the highest
// estimated 1RM (so 40kg x 10 beats 42.5kg x 3), most recent on ties.
// The current session is excluded so the number shown is what she has to
// beat today, not something she just lifted.
export async function getPersonalBest(
  userId: string,
  exerciseId: string,
  excludeSessionId?: string
): Promise<PersonalBest | null> {
  const best = await prisma.workoutSet.findFirst({
    where: {
      session: {
        userId,
        exerciseId,
        ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
      },
    },
    orderBy: [{ oneRepMax: 'desc' }, { session: { loggedAt: 'desc' } }],
    select: { weight: true, reps: true, session: { select: { loggedAt: true } } },
  })
  if (!best) return null
  return { weight: best.weight, reps: best.reps, date: formatDate(best.session.loggedAt) }
}
