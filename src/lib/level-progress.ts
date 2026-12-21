import { hasRealLevels, assignLevel, thresholdFor, type BenchmarkData } from '@/lib/level-utils'
import {
  kindOfSet,
  ladderFor,
  setScore,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

// Where she stands in an exercise's levels, and the set that would take her
// to the next one. Pure and client-safe.

export interface LevelStatus {
  // Her level - the first one while still below its threshold
  current: string
  // The next level and the 8-rep set that reaches it, with the same
  // equipment (null at the top level)
  next: { label: string; target: SetPerformance } | null
}

// The next level is always shown as an 8-rep max (8RM)
const TARGET_REPS = 8
// Brzycki overestimates long sets: for her level, a set counts as at most
// 12 reps (records still compare the real reps - see setScore)
export const MAX_LEVEL_REPS = 12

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

  // Thresholds are 1RM; her set counts as its estimated 1RM (Brzycki - see
  // calculations.ts), whatever weight and reps she did
  const score = setScore(exercise, { ...best, reps: Math.min(best.reps, MAX_LEVEL_REPS) })
  const sorted = [...benchmarks].sort((a, b) => a.levelOrder - b.levelOrder)
  // Below the first threshold she's still at the first level
  const current = assignLevel(score, benchmarks, bodyweightKg, ageYears) ?? sorted[0]
  const next = sorted.find((b) => b.levelOrder > current.levelOrder)
  if (!next) return { current: current.label, next: null }

  // The next level as an 8-rep set (always 8, whatever reps she did):
  // Brzycki solved for the weight - 1RM = w * 36 / (37 - 8)
  const threshold = thresholdFor(next, bodyweightKg, ageYears)
  let load = (threshold * (37 - TARGET_REPS)) / 36
  // Two dumbbells count together when comparing by total - each is half
  if (exercise.compareByTotal && best.equipment === 'DUMBBELL') load /= 2

  return {
    current: current.label,
    next: {
      label: next.label,
      target: { ...best, weight: weightAtLeast(best.equipment, load), reps: TARGET_REPS },
    },
  }
}

