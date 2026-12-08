import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { todayDateOnly, ageFromBirthDate } from '@/lib/date-utils'
import { getExerciseHistory } from '@/lib/personal-best'
import KeyExerciseLogger from '@/components/logging/KeyExerciseLogger'

type Params = { params: Promise<{ exerciseId: string }> }

export default async function TodayKeyExercisePage({ params }: Params) {
  const session = await getSession()
  if (!session) redirect('/login')

  const { exerciseId } = await params

  const [exercise, me] = await Promise.all([
    prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: {
        benchmarks: { orderBy: { levelOrder: 'asc' }, include: { points: true, agePoints: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { bodyweightKg: true, birthDate: true },
    }),
  ])
  if (!exercise) redirect('/log/today')

  // Today's workout if she already started one - never created here, only on
  // the first save, so opening the screen and leaving leaves nothing behind
  const workoutSession = await prisma.workoutSession.findFirst({
    where: { userId: session.user.id, exerciseId, loggedAt: { gte: todayDateOnly() } },
    include: { sets: { orderBy: { setNumber: 'asc' } } },
    orderBy: { loggedAt: 'desc' },
  })

  const history = await getExerciseHistory(session.user.id, exercise, workoutSession?.id)

  return (
    <KeyExerciseLogger
      sessionId={workoutSession?.id ?? null}
      start={{ exerciseId, resumeToday: true }}
      exerciseName={exercise.name}
      exercise={{
        equipment: exercise.equipment,
        bandAssists: exercise.bandAssists,
        compareByTotal: exercise.compareByTotal,
      }}
      history={history}
      youtubeUrl={exercise.youtubeUrl}
      benchmarks={exercise.benchmarks}
      bodyweightKg={me?.bodyweightKg ?? null}
      ageYears={me?.birthDate ? ageFromBirthDate(me.birthDate) : null}
      initialSets={(workoutSession?.sets ?? []).map((s) => ({
        setNumber: s.setNumber,
        weight: s.weight,
        reps: s.reps,
        volume: s.volume,
        bands: s.bands,
        equipment: s.equipment,
      }))}
      initialEstimated1RM={workoutSession?.estimated1RM ?? 0}
      backHref="/log/today"
    />
  )
}
