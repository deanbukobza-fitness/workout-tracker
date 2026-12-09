import { getTodaysKeyExercises } from '@/lib/key-exercises'
import { formatPerformance } from '@/lib/equipment'
import { getExerciseHistory } from '@/lib/personal-best'
import { headlineBest } from '@/lib/headline-best'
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
  // Her record in each, today included (nothing excluded from history)
  const bests = await Promise.all(
    keyExercises.map(async ({ exercise }) => {
      const best = headlineBest(exercise, await getExerciseHistory(athleteId, exercise))
      return [exercise.id, best ? formatPerformance(best) : null] as const
    })
  )
  const bestById = new Map(bests)
  return (
    <ExerciseChoiceView
      athleteName={athleteName}
      items={keyExercises.map(({ slot, exercise }) => ({
        slot,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        best: bestById.get(exercise.id) ?? null,
      }))}
      hrefFor={(exerciseId) => `${basePath}/${exerciseId}`}
      back={back}
    />
  )
}
