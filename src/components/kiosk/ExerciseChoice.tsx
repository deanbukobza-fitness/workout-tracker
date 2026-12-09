import { getTodaysKeyExercises } from '@/lib/key-exercises'
import { prisma } from '@/lib/prisma'
import { todayDateOnly } from '@/lib/date-utils'
import { formatPerformance } from '@/lib/equipment'
import ExerciseChoiceView from '@/components/kiosk/ExerciseChoiceView'

interface Props {
  athleteId: string
  athleteName: string
  // Each exercise links to `${basePath}/${exerciseId}`
  basePath: string
  back: { href: string; label: string }
}

// The exercise choice as its own page (phone flow and kiosk direct links)
export default async function ExerciseChoice({ athleteId, athleteName, basePath, back }: Props) {
  const keyExercises = await getTodaysKeyExercises()
  // What she already logged today, per exercise - shown so she can fix it
  const today = await prisma.workoutSession.findMany({
    where: {
      userId: athleteId,
      exerciseId: { in: keyExercises.map((k) => k.exercise.id) },
      loggedAt: { gte: todayDateOnly() },
    },
    select: { exerciseId: true, sets: { orderBy: { setNumber: 'desc' }, take: 1 } },
    orderBy: { loggedAt: 'desc' },
  })
  const done = new Map<string, string>()
  for (const s of today) {
    if (s.sets[0] && !done.has(s.exerciseId)) done.set(s.exerciseId, formatPerformance(s.sets[0]))
  }
  return (
    <ExerciseChoiceView
      athleteName={athleteName}
      items={keyExercises.map(({ slot, exercise }) => ({
        slot,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        done: done.get(exercise.id) ?? null,
      }))}
      hrefFor={(exerciseId) => `${basePath}/${exerciseId}`}
      back={back}
    />
  )
}
