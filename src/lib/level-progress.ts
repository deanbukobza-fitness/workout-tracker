import { hasRealLevels, assignLevel, thresholdFor, type BenchmarkData } from '@/lib/level-utils'
import { kindOfSet, ladderFor, setScore, type ExerciseEquipment, type SetPerformance } from '@/lib/equipment'

// Where she stands in an exercise's levels, and the set that would take her
// to the next one. Pure and client-safe.

export interface LevelStatus {
  // Her level, or null while still below the first one
  current: string | null
  // The next level and the set that reaches it, at her reps with the same
  // equipment (null at the top level)
  next: { label: string; target: SetPerformance } | null
}

// The smallest weight that exists for the equipment at or above `needed`
function weightAtLeast(equipment: SetPerformance['equipment'], needed: number): number {
  const ladder = ladderFor(equipment)
  const step = ladder?.find((w) => w >= needed - 1e-9)
  if (step !== undefined) return step
  return Math.ceil(needed / 2.5) * 2.5
}

// null when levels don't apply: no real thresholds for the exercise, no
// record yet, not weighted work, or equipment other than the one the
// thresholds are for (unless the exercise compares by total load)
export function levelStatus(
  exercise: ExerciseEquipment,
  benchmarks: BenchmarkData[],
  best: SetPerformance | null,
  bodyweightKg?: number | null,
  ageYears?: number | null
): LevelStatus | null {
  if (!best || !hasRealLevels(benchmarks) || kindOfSet(best) !== 'WEIGHT') return null
  const main = exercise.equipment[0] ?? null
  if (!exercise.compareByTotal && (best.equipment ?? main) !== main) return null

  const score = setScore(exercise, best)
  const current = assignLevel(score, benchmarks, bodyweightKg, ageYears)
  const next = [...benchmarks]
    .sort((a, b) => a.levelOrder - b.levelOrder)
    .find((b) => b.levelOrder > (current?.levelOrder ?? 0))
  if (!next) return { current: current?.label ?? null, next: null }

  // Brzycki, solved for the weight: 1RM = w * 36 / (37 - reps)
  const threshold = thresholdFor(next, bodyweightKg, ageYears)
  const reps = Math.min(best.reps, 36)
  let load = reps <= 1 ? threshold : (threshold * (37 - reps)) / 36
  // Two dumbbells count together when comparing by total - each is half
  if (exercise.compareByTotal && best.equipment === 'DUMBBELL') load /= 2

  return {
    current: current?.label ?? null,
    next: {
      label: next.label,
      target: { ...best, weight: weightAtLeast(best.equipment, load) },
    },
  }
}
