import {
  formatPerformanceWithTotal,
  kindOfSet,
  setScore,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

// An athlete's progress per exercise, for the admin's athlete screen (and,
// later, the monthly report). Pure: give it her sessions, get back one
// summary per exercise.

export interface ProgressSession {
  loggedAt: Date
  exercise: ExerciseEquipment & { id: string; name: string }
  sets: SetPerformance[]
}

export interface ProgressPoint {
  date: string // ISO
  value: number // kg on the bar/machine for weighted work, reps otherwise
  label: string // the set as she knows it, e.g. "12.5 ק״ג בכל צד × 8 חזרות (סה״כ 40 ק״ג)"
}

export interface MonthBest {
  label: string
  score: number
}

export interface ExerciseProgress {
  exerciseId: string
  exerciseName: string
  unit: 'ק״ג' | 'חזרות'
  points: ProgressPoint[] // oldest first, one per workout
  best: string
  thisMonth: MonthBest | null
  lastMonth: MonthBest | null
  trend: 'up' | 'down' | 'same' | null
}

const monthKey = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit' })
    .format(d)
    .slice(0, 7)

function previousMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

export function summarizeProgress(sessions: ProgressSession[], now = new Date()): ExerciseProgress[] {
  const byExercise = new Map<string, ProgressSession[]>()
  for (const s of sessions) {
    if (s.sets.length === 0) continue
    const list = byExercise.get(s.exercise.id) ?? []
    list.push(s)
    byExercise.set(s.exercise.id, list)
  }

  const thisKey = monthKey(now)
  const lastKey = previousMonthKey(thisKey)

  const summaries: ExerciseProgress[] = []
  for (const list of byExercise.values()) {
    const exercise = list[0].exercise
    const score = (set: SetPerformance) => setScore(exercise, set)
    const sorted = [...list].sort((a, b) => a.loggedAt.getTime() - b.loggedAt.getTime())

    // Her best set in each workout
    const bests = sorted.map((s) => ({
      at: s.loggedAt,
      set: s.sets.reduce((a, b) => (score(b) > score(a) ? b : a)),
    }))
    const weighted = bests.filter((b) => kindOfSet(b.set) === 'WEIGHT').length
    const unit = weighted >= bests.length / 2 ? 'ק״ג' : 'חזרות'

    const bestIn = (key: string): MonthBest | null => {
      const inMonth = bests.filter((b) => monthKey(b.at) === key)
      if (inMonth.length === 0) return null
      const top = inMonth.reduce((a, b) => (score(b.set) > score(a.set) ? b : a))
      return { label: formatPerformanceWithTotal(top.set), score: score(top.set) }
    }
    const thisMonth = bestIn(thisKey)
    const lastMonth = bestIn(lastKey)
    const overall = bests.reduce((a, b) => (score(b.set) > score(a.set) ? b : a))

    summaries.push({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      unit,
      points: bests.map((b) => ({
        date: b.at.toISOString(),
        value: unit === 'ק״ג' ? b.set.weight : b.set.reps,
        label: formatPerformanceWithTotal(b.set),
      })),
      best: formatPerformanceWithTotal(overall.set),
      thisMonth,
      lastMonth,
      trend:
        thisMonth && lastMonth
          ? thisMonth.score > lastMonth.score + 1e-9
            ? 'up'
            : thisMonth.score < lastMonth.score - 1e-9
              ? 'down'
              : 'same'
          : null,
    })
  }

  // Most recently trained first
  return summaries.sort(
    (a, b) => new Date(b.points.at(-1)!.date).getTime() - new Date(a.points.at(-1)!.date).getTime()
  )
}

