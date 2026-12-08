import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { todayDateOnly, ageFromBirthDate } from '@/lib/date-utils'
import { getExerciseHistory } from '@/lib/personal-best'
import KeyExerciseLogger from '@/components/logging/KeyExerciseLogger'

interface Props {
  athleteId: string
  exerciseId: string
  // Which channel the set was logged through, for the session record
  source: 'KIOSK' | 'QR'
  backHref: string
  finishHref: string
  // Where to go when the athlete or the exercise can't be used
  missingAthleteHref: string
  autoReturnSeconds?: number
}

// The key-exercise logger for an athlete, as opened from the kiosk or from a
// phone that scanned the kiosk's QR code. Resumes today's session for the
// exercise if she already started one, so reloading never duplicates it.
export default async function SharedLogger({
  athleteId,
  exerciseId,
  source,
  backHref,
  finishHref,
  missingAthleteHref,
  autoReturnSeconds,
}: Props) {
  const [exercise, athlete] = await Promise.all([
    prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: {
        benchmarks: { orderBy: { levelOrder: 'asc' }, include: { points: true, agePoints: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: athleteId },
      select: { role: true, isActive: true, bodyweightKg: true, birthDate: true },
    }),
  ])
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) redirect(missingAthleteHref)
  if (!exercise) redirect(backHref)

  let workoutSession = await prisma.workoutSession.findFirst({
    where: { userId: athleteId, exerciseId, loggedAt: { gte: todayDateOnly() } },
    include: { sets: { orderBy: { setNumber: 'asc' } } },
    orderBy: { loggedAt: 'desc' },
  })
  if (!workoutSession) {
    workoutSession = await prisma.workoutSession.create({
      data: { userId: athleteId, exerciseId, source },
      include: { sets: { orderBy: { setNumber: 'asc' } } },
    })
  }

  const history = await getExerciseHistory(athleteId, exercise, workoutSession.id)

  return (
    <KeyExerciseLogger
      sessionId={workoutSession.id}
      exerciseName={exercise.name}
      exercise={{
        equipment: exercise.equipment,
        bandAssists: exercise.bandAssists,
        compareByTotal: exercise.compareByTotal,
      }}
      history={history}
      youtubeUrl={exercise.youtubeUrl}
      benchmarks={exercise.benchmarks}
      bodyweightKg={athlete.bodyweightKg}
      ageYears={athlete.birthDate ? ageFromBirthDate(athlete.birthDate) : null}
      initialSets={workoutSession.sets.map((s) => ({
        setNumber: s.setNumber,
        weight: s.weight,
        reps: s.reps,
        volume: s.volume,
        bands: s.bands,
        equipment: s.equipment,
      }))}
      initialEstimated1RM={workoutSession.estimated1RM}
      backHref={backHref}
      finishHref={finishHref}
      autoReturnSeconds={autoReturnSeconds}
    />
  )
}
