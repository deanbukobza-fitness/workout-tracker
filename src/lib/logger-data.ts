import { prisma } from '@/lib/prisma'
import { todayDateOnly, ageFromBirthDate } from '@/lib/date-utils'
import { getExerciseHistory, type ExerciseHistory } from '@/lib/personal-best'
import type { BenchmarkData } from '@/lib/level-utils'
import type { Equipment, ExerciseEquipment } from '@/lib/equipment'

export interface LoggerSet {
  setNumber: number
  weight: number
  reps: number
  volume: number
  bands: string[]
  equipment: Equipment | null
}

// Everything the key-exercise logger needs for one athlete and exercise
export interface LoggerData {
  exerciseId: string
  exerciseName: string
  youtubeUrl: string | null
  exercise: ExerciseEquipment
  benchmarks: BenchmarkData[]
  history: ExerciseHistory
  bodyweightKg: number | null
  ageYears: number | null
  // Today's workout if she already started one (it's created on first save)
  sessionId: string | null
  initialSets: LoggerSet[]
  initialEstimated1RM: number
}

export interface LoggerAthlete {
  id: string
  bodyweightKg: number | null
  birthDate: Date | null
}

// The athlete, if she exists and is an active athlete
export async function findLoggerAthlete(athleteId: string): Promise<LoggerAthlete | null> {
  const athlete = await prisma.user.findUnique({
    where: { id: athleteId },
    select: { id: true, role: true, isActive: true, bodyweightKg: true, birthDate: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) return null
  return { id: athlete.id, bodyweightKg: athlete.bodyweightKg, birthDate: athlete.birthDate }
}

// Loads the logger's data for one exercise - null if the exercise is gone.
// Never creates a workout: that happens on the first save.
export async function loadLoggerData(
  athlete: LoggerAthlete,
  exerciseId: string
): Promise<LoggerData | null> {
  const [exercise, workoutSession] = await Promise.all([
    prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: {
        benchmarks: { orderBy: { levelOrder: 'asc' }, include: { points: true, agePoints: true } },
      },
    }),
    prisma.workoutSession.findFirst({
      where: { userId: athlete.id, exerciseId, loggedAt: { gte: todayDateOnly() } },
      include: { sets: { orderBy: { setNumber: 'asc' } } },
      orderBy: { loggedAt: 'desc' },
    }),
  ])
  if (!exercise) return null

  const history = await getExerciseHistory(athlete.id, exercise, workoutSession?.id)

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    youtubeUrl: exercise.youtubeUrl,
    exercise: {
      equipment: exercise.equipment,
      bandAssists: exercise.bandAssists,
      compareByTotal: exercise.compareByTotal,
    },
    benchmarks: exercise.benchmarks,
    history,
    bodyweightKg: athlete.bodyweightKg,
    ageYears: athlete.birthDate ? ageFromBirthDate(athlete.birthDate) : null,
    sessionId: workoutSession?.id ?? null,
    initialSets: (workoutSession?.sets ?? []).map((s) => ({
      setNumber: s.setNumber,
      weight: s.weight,
      reps: s.reps,
      volume: s.volume,
      bands: s.bands,
      equipment: s.equipment,
    })),
    initialEstimated1RM: workoutSession?.estimated1RM ?? 0,
  }
}
