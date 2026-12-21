// The day's workout as workout-builder serves it (GET /workouts/{id}),
// reduced to its exercises in order. Pure - see sync-daily-exercises.ts.

export interface BuilderWorkout {
  stations: {
    station_number: number
    exercises: { slot: number; exercise_id: number; exercise_name: string }[]
  }[]
}

export interface PlanEntry {
  position: number
  stationNumber: number
  externalId: number
  name: string
}

// Station by station, slot by slot; an exercise that appears twice (both
// sides, or in two stations) is listed once, where it first appears
export function planEntriesFromWorkout(workout: BuilderWorkout): PlanEntry[] {
  const seen = new Set<number>()
  const entries: PlanEntry[] = []
  const stations = [...(workout.stations ?? [])].sort((a, b) => a.station_number - b.station_number)
  for (const station of stations) {
    const exercises = [...(station.exercises ?? [])].sort((a, b) => a.slot - b.slot)
    for (const e of exercises) {
      if (seen.has(e.exercise_id)) continue
      seen.add(e.exercise_id)
      entries.push({
        position: entries.length + 1,
        stationNumber: station.station_number,
        externalId: e.exercise_id,
        name: e.exercise_name,
      })
    }
  }
  return entries
}
