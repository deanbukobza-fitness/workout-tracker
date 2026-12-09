import { recordGroup, setScore, type ExerciseEquipment, type SetPerformance } from '@/lib/equipment'
import type { ExerciseHistory, PersonalBest } from '@/lib/personal-best'

// The record shown to her, counting today's sets too (history leaves out
// today's workout, so it holds the record to beat). Client-safe: no
// database access.

function bestOf(
  exercise: ExerciseEquipment,
  previous: PersonalBest | undefined,
  todaySets: SetPerformance[]
): PersonalBest | null {
  let best: PersonalBest | null = previous ?? null
  for (const s of todaySets) {
    if (!best || setScore(exercise, s) > setScore(exercise, best)) {
      best = { weight: s.weight, reps: s.reps, bands: s.bands, equipment: s.equipment, date: 'היום' }
    }
  }
  return best
}

// Her record for what's selected right now (same record group as `entry`)
export function bestWithToday(
  exercise: ExerciseEquipment,
  history: ExerciseHistory,
  entry: SetPerformance,
  todaySets: SetPerformance[]
): PersonalBest | null {
  const group = recordGroup(exercise, entry)
  return bestOf(
    exercise,
    history.bests[group],
    todaySets.filter((s) => recordGroup(exercise, s) === group)
  )
}

// The one record to show for an exercise before it's opened: with the
// equipment of today's set, else the one she used last, else the
// exercise's first option - or any record she has, if those have none
export function headlineBest(
  exercise: ExerciseEquipment,
  history: ExerciseHistory,
  todaySets: SetPerformance[] = []
): PersonalBest | null {
  const equipment =
    todaySets.at(-1)?.equipment ?? history.lastEquipment ?? exercise.equipment[0] ?? null
  const probe: SetPerformance = { weight: 1, reps: 1, bands: ['red'], equipment }
  return (
    bestWithToday(exercise, history, probe, todaySets) ??
    Object.values(history.bests)[0] ??
    null
  )
}
