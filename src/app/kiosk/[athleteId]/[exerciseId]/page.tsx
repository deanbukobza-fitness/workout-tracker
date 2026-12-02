import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { todayDateOnly, ageFromBirthDate } from '@/lib/date-utils'
import { getExerciseHistory } from '@/lib/personal-best'
import KeyExerciseLogger from '@/components/logging/KeyExerciseLogger'

type Params = { params: Promise<{ athleteId: string; exerciseId: string }> }

export default async function KioskExercisePage({ params }: Params) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') redirect('/dashboard')

  const { athleteId, exerciseId } = await params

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
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) redirect('/kiosk')
  if (!exercise) redirect(`/kiosk/${athleteId}`)

  // Resume today's in-progress session for this exercise, if one exists,
  // instead of creating a new one every time this page loads
  let workoutSession = await prisma.workoutSession.findFirst({
    where: { userId: athleteId, exerciseId, loggedAt: { gte: todayDateOnly() } },
    include: { sets: { orderBy: { setNumber: 'asc' } } },
    orderBy: { loggedAt: 'desc' },
  })
  if (!workoutSession) {
    workoutSession = await prisma.workoutSession.create({
      data: { userId: athleteId, exerciseId, source: 'KIOSK' },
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
      backHref={`/kiosk/${athleteId}`}
      finishHref="/kiosk"
    />
  )
}
