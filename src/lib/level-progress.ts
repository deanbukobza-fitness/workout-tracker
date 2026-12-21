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
  // The next level and the nearest set that reaches it - the lightest
  // weight from hers up that gets there in at most MAX_LEVEL_REPS, at the
  // fewest reps - with the same equipment (null at the top level)
  next: { label: string; target: SetPerformance } | null
}

// Brzycki overestimates long sets more and more: for her level a set counts
// as at most 15 reps (about 9% high there; records still compare the real
// reps - see setScore). Targets stay within it, so doing the target always
// reaches the level.
export const MAX_LEVEL_REPS = 15

// Weights to try for a target, lightest first, from `from` up: the ones
// that exist for the equipment, then 2.5kg steps past its heaviest (or
// from `from`, for an unassigned exercise)
function weightsFrom(equipment: SetPerformance['equipment'], from: number): number[] {
  const ladder = (ladderFor(equipment) ?? []).filter((w) => w >= from - 1e-9)
  const start = ladder.length > 0 ? ladder[ladder.length - 1] + 2.5 : from
  const beyond = Array.from({ length: 200 }, (_, i) => Math.round((start + i * 2.5) * 100) / 100)
  return [...ladder, ...beyond]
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
  const levelScore = (s: SetPerformance) =>
    setScore(exercise, { ...s, reps: Math.min(s.reps, MAX_LEVEL_REPS) })
  const score = levelScore(best)
  const sorted = [...benchmarks].sort((a, b) => a.levelOrder - b.levelOrder)
  // Below the first threshold she's still at the first level
  const current = assignLevel(score, benchmarks, bodyweightKg, ageYears) ?? sorted[0]
  const next = sorted.find((b) => b.levelOrder > current.levelOrder)
  if (!next) return { current: current.label, next: null }

  // The nearest set that reaches the next level: the lightest weight from
  // hers up that gets there within MAX_LEVEL_REPS, at the fewest reps
  // (scored the same way as her own sets, two dumbbells counted together
  // when comparing by total)
  const threshold = thresholdFor(next, bodyweightKg, ageYears)
  for (const weight of weightsFrom(best.equipment, best.weight)) {
    for (let reps = 1; reps <= MAX_LEVEL_REPS; reps++) {
      const target = { ...best, weight, reps }
      if (levelScore(target) >= threshold - 1e-9) {
        return { current: current.label, next: { label: next.label, target } }
      }
    }
  }
  return { current: current.label, next: null }
}

