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
  // fewest reps - with the same equipment (null at the top level).
  // alternative: a heavier weight that gets there in ALT_MIN_REPS to
  // ALT_MAX_REPS, when the nearest set takes more than ALT_MAX_REPS
  next: { label: string; target: SetPerformance; alternative: SetPerformance | null } | null
}

// Brzycki overestimates long sets more and more: for her level a set counts
// as at most 15 reps (about 9% high there; records still compare the real
// reps - see setScore). Targets stay within it, so doing the target always
// reaches the level.
export const MAX_LEVEL_REPS = 15

// The heavier alternative is a low-rep set: at least 8, at most 10 reps
export const ALT_MIN_REPS = 8
export const ALT_MAX_REPS = 10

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
  // Fewest reps at a weight that reach the next level (null: not within
  // MAX_LEVEL_REPS)
  const repsNeeded = (weight: number): number | null => {
    for (let reps = 1; reps <= MAX_LEVEL_REPS; reps++) {
      if (levelScore({ ...best, weight, reps }) >= threshold - 1e-9) return reps
    }
    return null
  }

  const weights = weightsFrom(best.equipment, best.weight)
  for (let i = 0; i < weights.length; i++) {
    const reps = repsNeeded(weights[i])
    if (reps === null) continue
    const target = { ...best, weight: weights[i], reps }
    // Already a low-rep set: no second option needed
    let alternative: SetPerformance | null = null
    if (reps > ALT_MAX_REPS) {
      // The next heavier weight that gets there in at most ALT_MAX_REPS,
      // shown with at least ALT_MIN_REPS
      for (const weight of weights.slice(i + 1)) {
        const r = repsNeeded(weight)
        if (r !== null && r <= ALT_MAX_REPS) {
          alternative = { ...best, weight, reps: Math.max(ALT_MIN_REPS, r) }
          break
        }
      }
    }
    return { current: current.label, next: { label: next.label, target, alternative } }
  }
  return { current: current.label, next: null }
}

