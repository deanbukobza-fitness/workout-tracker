import { brzycki1RM } from '@/lib/calculations'

// Mirrors the EquipmentType enum in prisma/schema.prisma. Kept as a plain
// union so client components can use it without importing the Prisma client.
export type Equipment =
  | 'BARBELL_OLYMPIC'
  | 'BARBELL_SHORT'
  | 'DUMBBELL'
  | 'KETTLEBELL'
  | 'CABLE'
  | 'BODYWEIGHT'
  | 'BAND'

export const EQUIPMENT_OPTIONS: { value: Equipment; label: string }[] = [
  { value: 'BARBELL_OLYMPIC', label: 'מוט אולימפי' },
  { value: 'BARBELL_SHORT', label: 'מוט קצר (10 ק״ג)' },
  { value: 'DUMBBELL', label: 'משקולות יד' },
  { value: 'KETTLEBELL', label: 'קטלבל' },
  { value: 'CABLE', label: 'פולי' },
  { value: 'BODYWEIGHT', label: 'משקל גוף' },
  { value: 'BAND', label: 'גומיות' },
]

export function isEquipment(value: unknown): value is Equipment {
  return EQUIPMENT_OPTIONS.some((o) => o.value === value)
}

export function equipmentLabel(equipment: Equipment | null | undefined): string {
  return EQUIPMENT_OPTIONS.find((o) => o.value === equipment)?.label ?? 'לא שויך'
}

// How a set of this equipment is entered and compared: by weight, by reps
// alone, or by band color. Unassigned exercises behave as weighted.
export type SetKind = 'WEIGHT' | 'BODYWEIGHT' | 'BAND'

export function kindOf(equipment: Equipment | null | undefined): SetKind {
  if (equipment === 'BODYWEIGHT') return 'BODYWEIGHT'
  if (equipment === 'BAND') return 'BAND'
  return 'WEIGHT'
}

// ─── Weights ──────────────────────────────────────────────────────────────────

function range(from: number, to: number, step: number): number[] {
  const out: number[] = []
  for (let i = 0; from + i * step <= to + 1e-9; i++) out.push(Math.round((from + i * step) * 100) / 100)
  return out
}

// The weights that physically exist in the studio for each kind of
// equipment. Barbells are the total on the bar (bar included): the lightest
// plates are 1.25kg a side, so totals move in 2.5kg steps from the bar's own
// weight. Dumbbells and kettlebells are the weight of a single one.
const LADDERS: Partial<Record<Equipment, number[]>> = {
  BARBELL_OLYMPIC: range(15, 200, 2.5),
  BARBELL_SHORT: range(10, 150, 2.5),
  DUMBBELL: [...range(2, 10, 1), ...range(12.5, 40, 2.5)],
  KETTLEBELL: [10, 12, 14, 16, 20, 24, 28, 32],
  CABLE: range(4.5, 99, 4.5),
}

const DEFAULT_WEIGHT: Partial<Record<Equipment, number>> = {
  BARBELL_OLYMPIC: 20,
  BARBELL_SHORT: 10,
  DUMBBELL: 5,
  KETTLEBELL: 10,
  CABLE: 22.5,
}

const FREE_STEP = 2.5

export function ladderFor(equipment: Equipment | null | undefined): number[] | null {
  return (equipment && LADDERS[equipment]) || null
}

export function defaultWeight(equipment: Equipment | null | undefined): number {
  return (equipment && DEFAULT_WEIGHT[equipment]) ?? 20
}

// Nearest weight that exists for this equipment (unassigned: unchanged)
export function snapWeight(equipment: Equipment | null | undefined, weight: number): number {
  const ladder = ladderFor(equipment)
  if (!ladder) return Math.max(0, weight)
  return ladder.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), ladder[0])
}

export function nextWeight(equipment: Equipment | null | undefined, weight: number): number {
  const ladder = ladderFor(equipment)
  if (!ladder) return Math.round((weight + FREE_STEP) * 10) / 10
  return ladder.find((w) => w > weight + 1e-9) ?? ladder[ladder.length - 1]
}

export function prevWeight(equipment: Equipment | null | undefined, weight: number): number {
  const ladder = ladderFor(equipment)
  if (!ladder) return Math.max(0, Math.round((weight - FREE_STEP) * 10) / 10)
  return [...ladder].reverse().find((w) => w < weight - 1e-9) ?? ladder[0]
}

export function isValidWeight(equipment: Equipment | null | undefined, weight: number): boolean {
  if (!Number.isFinite(weight) || weight <= 0) return false
  const ladder = ladderFor(equipment)
  return !ladder || ladder.some((w) => Math.abs(w - weight) < 1e-6)
}

export function weightFieldLabel(equipment: Equipment | null | undefined): string {
  switch (equipment) {
    case 'DUMBBELL':
      return 'משקל משקולת אחת (ק״ג)'
    case 'KETTLEBELL':
      return 'משקל הקטלבל (ק״ג)'
    case 'CABLE':
      return 'משקל במכונה (ק״ג)'
    case 'BARBELL_OLYMPIC':
    case 'BARBELL_SHORT':
      return 'משקל כולל, עם המוט (ק״ג)'
    default:
      return 'משקל (ק״ג)'
  }
}

// ─── Bands ────────────────────────────────────────────────────────────────────

// The studio's resistance bands, lightest to strongest. A combination's
// strength is the sum of its bands' ranks.
export const BANDS = [
  { key: 'red', label: 'אדומה', rank: 1, color: '#c0392b' },
  { key: 'black', label: 'שחורה', rank: 2, color: '#2b2b2b' },
  { key: 'purple', label: 'סגולה', rank: 3, color: '#7d4f9e' },
  { key: 'green', label: 'ירוקה', rank: 4, color: '#3f8f5a' },
] as const

const MAX_BAND_STRENGTH = BANDS.reduce((sum, b) => sum + b.rank, 0)

// Known band keys only, without duplicates, strongest first
export function normalizeBands(bands: unknown): string[] {
  if (!Array.isArray(bands)) return []
  return [...BANDS].reverse().filter((b) => bands.includes(b.key)).map((b) => b.key)
}

function bandStrength(bands: string[]): number {
  return BANDS.filter((b) => bands.includes(b.key)).reduce((sum, b) => sum + b.rank, 0)
}

export function bandsLabel(bands: string[]): string {
  const labels = normalizeBands(bands).map((key) => BANDS.find((b) => b.key === key)!.label)
  return `גומייה ${labels.join(' + ')}`
}

// ─── Records ──────────────────────────────────────────────────────────────────

export interface SetPerformance {
  weight: number
  reps: number
  bands: string[]
}

// Which kind a stored set is, from its own data - so a set logged before its
// exercise was given (or changed) an equipment type is never compared against
// sets of another kind.
export function kindOfSet(set: { weight: number; bands: string[] }): SetKind {
  if (set.bands.length > 0) return 'BAND'
  return set.weight > 0 ? 'WEIGHT' : 'BODYWEIGHT'
}

// The single number records are compared by. Weighted: estimated 1RM.
// Bodyweight: reps. Bands: how hard the band makes it first, reps second.
export function setScore(
  equipment: Equipment | null | undefined,
  bandAssists: boolean,
  set: SetPerformance
): number {
  const kind = kindOf(equipment)
  if (kind === 'BODYWEIGHT') return set.reps
  if (kind === 'BAND') {
    const strength = bandStrength(set.bands)
    const difficulty = bandAssists ? MAX_BAND_STRENGTH + 1 - strength : strength
    return difficulty * 1000 + set.reps
  }
  return brzycki1RM(set.weight, set.reps)
}

// What a session's "volume" counts: kg lifted for weighted sets, total reps
// otherwise
export function setVolume(equipment: Equipment | null | undefined, set: SetPerformance): number {
  return kindOf(equipment) === 'WEIGHT' ? set.weight * set.reps : set.reps
}

export function volumeUnit(equipment: Equipment | null | undefined): string {
  return kindOf(equipment) === 'WEIGHT' ? 'ק״ג' : 'חזרות'
}

function formatKg(weight: number): string {
  return String(Math.round(weight * 100) / 100)
}

// A set as shown to the athlete, e.g. "40 ק״ג × 10 חזרות"
export function formatPerformance(equipment: Equipment | null | undefined, set: SetPerformance): string {
  const kind = kindOfSet(set)
  if (kind === 'BODYWEIGHT') return `${set.reps} חזרות`
  if (kind === 'BAND') return `${bandsLabel(set.bands)} × ${set.reps} חזרות`
  const perHand = equipment === 'DUMBBELL' ? ' בכל יד' : ''
  return `${formatKg(set.weight)} ק״ג${perHand} × ${set.reps} חזרות`
}
