import { getTodaysKeyExercises } from '@/lib/key-exercises'
import ExerciseChoiceView from '@/components/kiosk/ExerciseChoiceView'

interface Props {
  athleteName: string
  // Each exercise links to `${basePath}/${exerciseId}`
  basePath: string
  back: { href: string; label: string }
}

// The exercise choice as its own page (phone flow and kiosk direct links)
export default async function ExerciseChoice({ athleteName, basePath, back }: Props) {
  const keyExercises = await getTodaysKeyExercises()
  return (
    <ExerciseChoiceView
      athleteName={athleteName}
      items={keyExercises.map(({ slot, exercise }) => ({
        slot,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
      }))}
      hrefFor={(exerciseId) => `${basePath}/${exerciseId}`}
      back={back}
    />
  )
}
