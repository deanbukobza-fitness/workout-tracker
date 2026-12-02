import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'
import { kindOf, kindOfSet, setScore, type Equipment } from '@/lib/equipment'

export interface PersonalBest {
  weight: number
  reps: number
  bands: string[]
  date: string
}

// An athlete's best previous set in an exercise - the set with the highest
// score for its equipment (estimated 1RM for weights, so 40kg x 10 beats
// 42.5kg x 3; reps for bodyweight; band difficulty then reps for bands),
// most recent on ties. Only sets of the exercise's current kind count, and
// the current session is excluded so the number shown is what she has to
// beat today, not something she just lifted.
export async function getPersonalBest(
  userId: string,
  exercise: { id: string; equipment: Equipment | null; bandAssists: boolean },
  excludeSessionId?: string
): Promise<PersonalBest | null> {
  const kind = kindOf(exercise.equipment)
  const sets = (
    await prisma.workoutSet.findMany({
      where: {
        session: {
          userId,
          exerciseId: exercise.id,
          ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
        },
      },
      orderBy: { session: { loggedAt: 'desc' } },
      select: { weight: true, reps: true, bands: true, session: { select: { loggedAt: true } } },
    })
  ).filter((s) => kindOfSet(s) === kind)

  let best: (typeof sets)[number] | null = null
  let bestScore = -Infinity
  for (const s of sets) {
    const score = setScore(exercise.equipment, exercise.bandAssists, s)
    if (score > bestScore) {
      best = s
      bestScore = score
    }
  }
  if (!best) return null
  return {
    weight: best.weight,
    reps: best.reps,
    bands: best.bands,
    date: formatDate(best.session.loggedAt),
  }
}
