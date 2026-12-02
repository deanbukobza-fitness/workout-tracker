import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'
import {
  equipmentKey,
  recordGroup,
  setScore,
  type Equipment,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

export interface PersonalBest extends SetPerformance {
  date: string
}

export interface ExerciseHistory {
  // Best previous set in each record group (see recordGroup) - the set with
  // the highest score, so 40kg x 10 beats 42.5kg x 3; most recent on ties
  bests: Record<string, PersonalBest>
  // Best previous set with each equipment (key: equipment, or "FREE" for an
  // unassigned exercise) - the starting values when she picks that equipment
  byEquipment: Record<string, PersonalBest>
  // The equipment she used last time, if it's still one of the exercise's
  // options - pre-selected so most days she changes nothing
  lastEquipment: Equipment | null
}

// An athlete's history in an exercise, as needed to open the logger. The
// current session is excluded so the record shown is what she has to beat
// today, not something she just lifted.
export async function getExerciseHistory(
  userId: string,
  exercise: ExerciseEquipment & { id: string },
  excludeSessionId?: string
): Promise<ExerciseHistory> {
  const sets = await prisma.workoutSet.findMany({
    where: {
      session: {
        userId,
        exerciseId: exercise.id,
        ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
      },
    },
    orderBy: [{ session: { loggedAt: 'desc' } }, { setNumber: 'desc' }],
    select: {
      weight: true,
      reps: true,
      bands: true,
      equipment: true,
      session: { select: { loggedAt: true } },
    },
  })

  const bests: Record<string, PersonalBest> = {}
  const byEquipment: Record<string, PersonalBest> = {}
  const bestScores: Record<string, number> = {}
  const equipmentScores: Record<string, number> = {}
  for (const s of sets) {
    const score = setScore(exercise, s)
    const best: PersonalBest = {
      weight: s.weight,
      reps: s.reps,
      bands: s.bands,
      equipment: s.equipment,
      date: formatDate(s.session.loggedAt),
    }
    const group = recordGroup(exercise, s)
    if (!(group in bestScores) || score > bestScores[group]) {
      bestScores[group] = score
      bests[group] = best
    }
    const key = equipmentKey(exercise, s)
    if (!(key in equipmentScores) || score > equipmentScores[key]) {
      equipmentScores[key] = score
      byEquipment[key] = best
    }
  }

  const last = sets.find((s) => s.equipment && exercise.equipment.includes(s.equipment))
  return { bests, byEquipment, lastEquipment: last?.equipment ?? null }
}
