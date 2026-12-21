import type { ReactNode } from 'react'
import { getTodaysExerciseList, getTodaysKeyExercises, type ListedExercise } from '@/lib/key-exercises'
import { formatPerformance } from '@/lib/equipment'
import { getExerciseHistory } from '@/lib/personal-best'
import { headlineBest } from '@/lib/headline-best'
import ExerciseChoiceView from '@/components/kiosk/ExerciseChoiceView'

interface Props {
  athleteId: string
  athleteName: string
  // Each exercise links to `${basePath}/${exerciseId}`
  basePath: string
  back: { href: string; label: string; plain?: boolean }
  // The whole day's workout (phones) instead of just its 2 month exercises
  // (the kiosk); falls back to those when there's no workout today
  wholePlan?: boolean
  footer?: ReactNode
  listTitle?: string
}

// The exercise choice as its own page (phone flow and kiosk direct links)
export default async function ExerciseChoice({
  athleteId,
  athleteName,
  basePath,
  back,
  wholePlan,
  footer,
  listTitle,
}: Props) {
  const entries: ListedExercise[] = wholePlan
    ? await getTodaysExerciseList()
    : (await getTodaysKeyExercises()).map(({ slot, exercise }) => ({ slot, exercise }))

  // Her record in each, today included (nothing excluded from history)
  const items = await Promise.all(
    entries.map(async ({ slot, caption, exercise }) => {
      const best = headlineBest(exercise, await getExerciseHistory(athleteId, exercise))
      return {
        slot,
        caption,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        best: best ? formatPerformance(best) : null,
      }
    })
  )
  return (
    <ExerciseChoiceView
      athleteName={athleteName}
      items={items}
      hrefFor={(exerciseId) => `${basePath}/${exerciseId}`}
      back={back}
      footer={footer}
      listTitle={listTitle}
    />
  )
}
