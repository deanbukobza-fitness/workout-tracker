import { brzycki1RM } from '@/lib/calculations'

// Mirrors the EquipmentType enum in prisma/schema.prisma. Kept as a plain
// union so client components can use it without importing the Prisma client.
export type Equipment =
  | 'BARBELL_OLYMPIC'
  | 'BARBELL_SHORT'
  | 'EZ_BAR'
  | 'TRAP_BAR'
  | 'SMITH'
  | 'LANDMINE'
  | 'DUMBBELL'
  | 'KETTLEBELL'
  | 'CABLE'
  | 'BODYWEIGHT'
  | 'BAND'

export const EQUIPMENT_OPTIONS: { value: Equipment; label: string; short: string }[] = [
  { value: 'DUMBBELL', label: 'משקולות יד', short: 'משקולות יד' },
  { value: 'BARBELL_SHORT', label: 'מוט קצר (10 ק״ג)', short: 'מוט קצר' },
  { value: 'EZ_BAR', label: 'מוט W (7.5 ק״ג)', short: 'מוט W' },
  { value: 'TRAP_BAR', label: 'טראפ בר (23 ק״ג)', short: 'טראפ בר' },
  { value: 'SMITH', label: 'סמית משין (15 ק״ג)', short: 'סמית משין' },
  { value: 'LANDMINE', label: 'לנדמיין (מוט 20 ק״ג)', short: 'לנדמיין' },
  { value: 'BARBELL_OLYMPIC', label: 'מוט אולימפי', short: 'מוט אולימפי' },
  { value: 'KETTLEBELL', label: 'קטלבל', short: 'קטלבל' },
  { value: 'CABLE', label: 'פולי', short: 'פולי' },
  { value: 'BODYWEIGHT', label: 'משקל גוף', short: 'משקל גוף' },
  { value: 'BAND', label: 'גומיות', short: 'גומיות' },
]

export function isEquipment(value: unknown): value is Equipment {
  return EQUIPMENT_OPTIONS.some((o) => o.value === value)
}

// Known values only, without duplicates, in the order given
export function normalizeEquipmentList(value: unknown): Equipment[] {
  if (!Array.isArray(value)) return []
  return value.filter((v, i): v is Equipment => isEquipment(v) && value.indexOf(v) === i)
}

export function equipmentShortLabel(equipment: Equipment): string {
  return EQUIPMENT_OPTIONS.find((o) => o.value === equipment)?.short ?? ''
}

// The settings of an exercise that decide how its sets are entered and compared
export interface ExerciseEquipment {
  equipment: Equipment[]
  bandAssists: boolean
  compareByTotal: boolean
}

// How a set is entered and compared: by weight, by reps alone, or by band.
// No equipment (unassigned exercise) behaves as weighted.
export type SetKind = 'WEIGHT' | 'BODYWEIGHT' | 'BAND'

export function kindOf(equipment: Equipment | null | undefined): SetKind {
  if (equipment === 'BODYWEIGHT') return 'BODYWEIGHT'
  if (equipment === 'BAND') return 'BAND'
  return 'WEIGHT'
}

// The kind an exercise is shown as where a single answer is needed (lists,
// charts, levels): that of its first option
export function primaryKind(exercise: { equipment: Equipment[] }): SetKind {
  return kindOf(exercise.equipment[0])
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
  EZ_BAR: range(7.5, 100, 2.5),
  TRAP_BAR: range(23, 250, 2.5),
  SMITH: range(15, 200, 2.5),
  // Plates go on one end only, so the total moves by a single 1.25kg plate
  LANDMINE: range(20, 150, 1.25),
  DUMBBELL: [...range(2, 10, 1), ...range(12.5, 40, 2.5)],
  KETTLEBELL: [10, 12, 14, 16, 20, 24, 28, 32],
  CABLE: range(4.5, 99, 4.5),
}

const DEFAULT_WEIGHT: Partial<Record<Equipment, number>> = {
  BARBELL_OLYMPIC: 15,
  BARBELL_SHORT: 10,
  EZ_BAR: 7.5,
  TRAP_BAR: 23,
  SMITH: 15,
  LANDMINE: 20,
  DUMBBELL: 5,
  KETTLEBELL: 10,
  CABLE: 22.5,
}

const FREE_STEP = 2.5

// Bars loaded with plates on both ends. Sets store the total (bar included),
// but the athlete enters only the plates on one side - no arithmetic at the
// station - and the total is worked out from the bar's weight. (Landmine
// is loaded on one end only, so it's entered as a total.)
const BAR_WEIGHT: Partial<Record<Equipment, number>> = {
  BARBELL_OLYMPIC: 15,
  BARBELL_SHORT: 10,
  EZ_BAR: 7.5,
  TRAP_BAR: 23,
  SMITH: 15,
}

export function isTwoSidedBar(equipment: Equipment | null | undefined): equipment is Equipment {
  return !!equipment && equipment in BAR_WEIGHT
}

const round2 = (n: number) => Math.round(n * 100) / 100

// Plates on one side, from a total on a two-sided bar
export function platesPerSide(equipment: Equipment, total: number): number {
  return Math.max(0, round2((total - BAR_WEIGHT[equipment]!) / 2))
}

// The total on a two-sided bar, from the plates on one side
export function totalFromPerSide(equipment: Equipment, perSide: number): number {
  return round2(BAR_WEIGHT[equipment]! + 2 * Math.max(0, perSide))
}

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
    case 'EZ_BAR':
    case 'TRAP_BAR':
    case 'SMITH':
      return 'פלטות בצד אחד (ק״ג)'
    case 'LANDMINE':
      return 'משקל כולל, עם המוט (ק״ג)'
    default:
      return 'משקל (ק״ג)'
  }
}

// ─── Bands ────────────────────────────────────────────────────────────────────

// The studio's resistance bands, lightest to strongest. A combination's
// strength is the sum of its bands' ranks - so red + purple (4) is more
// band than red + black (3).
export const BANDS = [
  { key: 'red', label: 'אדומה', rank: 1, color: '#c0392b' },
  { key: 'black', label: 'שחורה', rank: 2, color: '#2b2b2b' },
  { key: 'purple', label: 'סגולה', rank: 3, color: '#7d4f9e' },
  { key: 'green', label: 'ירוקה', rank: 4, color: '#3f8f5a' },
] as const

// Stored in place of colors for an assisted exercise done without any band -
// the hardest level
export const NO_BAND = 'none'

const MAX_BAND_STRENGTH = BANDS.reduce((sum, b) => sum + b.rank, 0)

// Known band keys only, without duplicates, strongest first. "No band" can't
// be combined with a band.
export function normalizeBands(bands: unknown): string[] {
  if (!Array.isArray(bands)) return []
  const colors = [...BANDS].reverse().filter((b) => bands.includes(b.key)).map((b) => b.key)
  if (colors.length > 0) return colors
  return bands.includes(NO_BAND) ? [NO_BAND] : []
}

function bandStrength(bands: string[]): number {
  return BANDS.filter((b) => bands.includes(b.key)).reduce((sum, b) => sum + b.rank, 0)
}

export function bandsLabel(bands: string[]): string {
  const normalized = normalizeBands(bands)
  if (normalized[0] === NO_BAND) return 'בלי גומייה'
  const labels = normalized.map((key) => BANDS.find((b) => b.key === key)!.label)
  return `גומייה ${labels.join(' + ')}`
}

// ─── Records ──────────────────────────────────────────────────────────────────

export interface SetPerformance {
  weight: number
  reps: number
  bands: string[]
  equipment: Equipment | null
}

// Which kind a stored set is, from its own data - so a set logged before its
// exercise was given (or changed) an equipment type is never compared against
// sets of another kind.
export function kindOfSet(set: { weight: number; bands: string[]; equipment?: Equipment | null }): SetKind {
  if (set.equipment) return kindOf(set.equipment)
  if (set.bands.length > 0) return 'BAND'
  return set.weight > 0 ? 'WEIGHT' : 'BODYWEIGHT'
}

// The equipment a stored set counts as. Sets logged before equipment was
// recorded count as the exercise's first weighted option.
function effectiveEquipment(exercise: ExerciseEquipment, set: SetPerformance): Equipment | null {
  if (set.equipment) return set.equipment
  if (kindOfSet(set) !== 'WEIGHT') return null
  return exercise.equipment.find((e) => kindOf(e) === 'WEIGHT') ?? null
}

// Key for "sets done with this equipment" - "FREE" for an unassigned exercise
export function equipmentKey(exercise: ExerciseEquipment, set: SetPerformance): string {
  return effectiveEquipment(exercise, set) ?? (kindOfSet(set) === 'WEIGHT' ? 'FREE' : kindOfSet(set))
}

// Sets are only compared within the same group: one per kind of non-weighted
// work, and for weighted work one per equipment - or a single group when the
// exercise compares by total load.
export function recordGroup(exercise: ExerciseEquipment, set: SetPerformance): string {
  const kind = kindOfSet(set)
  if (kind !== 'WEIGHT') return kind
  if (exercise.compareByTotal) return 'WEIGHT'
  return `WEIGHT:${effectiveEquipment(exercise, set) ?? 'FREE'}`
}

// The weight a set counts as: two dumbbells add up when comparing by total.
// Only sets recorded as dumbbells are doubled - older sets have no recorded
// equipment and count at face value.
function load(exercise: ExerciseEquipment, set: SetPerformance): number {
  const doubled = exercise.compareByTotal && set.equipment === 'DUMBBELL'
  return doubled ? set.weight * 2 : set.weight
}

// The single number records are compared by, within a record group.
// Weighted: estimated 1RM. Bodyweight: reps. Bands: how hard the band makes
// it first, reps second.
export function setScore(exercise: ExerciseEquipment, set: SetPerformance): number {
  const kind = kindOfSet(set)
  if (kind === 'BODYWEIGHT') return set.reps
  if (kind === 'BAND') {
    const strength = bandStrength(set.bands)
    const difficulty = exercise.bandAssists ? MAX_BAND_STRENGTH + 1 - strength : strength
    return difficulty * 1000 + set.reps
  }
  return brzycki1RM(load(exercise, set), set.reps)
}

// What a session's "volume" counts: kg lifted for weighted sets, total reps
// otherwise
export function setVolume(exercise: ExerciseEquipment, set: SetPerformance): number {
  return kindOfSet(set) === 'WEIGHT' ? load(exercise, set) * set.reps : set.reps
}

export function volumeUnit(exercise: { equipment: Equipment[] }): string {
  return primaryKind(exercise) === 'WEIGHT' ? 'ק״ג' : 'חזרות'
}

function formatKg(weight: number): string {
  return String(Math.round(weight * 100) / 100)
}

// A set as shown to the athlete, e.g. "40 ק״ג × 10 חזרות" - on a
// two-sided bar, the plates on one side: "12.5 ק״ג בכל צד × 10 חזרות"
export function formatPerformance(set: SetPerformance): string {
  const kind = kindOfSet(set)
  if (kind === 'BODYWEIGHT') return `משקל גוף × ${set.reps} חזרות`
  if (kind === 'BAND') return `${bandsLabel(set.bands)} × ${set.reps} חזרות`
  if (isTwoSidedBar(set.equipment)) {
    return `${formatKg(platesPerSide(set.equipment, set.weight))} ק״ג בכל צד × ${set.reps} חזרות`
  }
  const perHand = set.equipment === 'DUMBBELL' ? ' בכל יד' : ''
  return `${formatKg(set.weight)} ק״ג${perHand} × ${set.reps} חזרות`
}

// The total on the bar, for sets entered per side - "סה״כ 40 ק״ג"; null
// for anything else
export function formatTotal(set: SetPerformance): string | null {
  if (kindOfSet(set) !== 'WEIGHT' || !isTwoSidedBar(set.equipment)) return null
  return `סה״כ ${formatKg(set.weight)} ק״ג`
}

// Both on one line, where there's room for a single line
export function formatPerformanceWithTotal(set: SetPerformance): string {
  const total = formatTotal(set)
  return total ? `${formatPerformance(set)} (${total})` : formatPerformance(set)
}
