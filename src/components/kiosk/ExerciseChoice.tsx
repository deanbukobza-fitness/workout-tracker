import type { ReactNode } from 'react'
import { getTodaysKeyExercises, getTodaysPlanExercises } from '@/lib/key-exercises'
import { formatPerformance } from '@/lib/equipment'
import { getExerciseHistory } from '@/lib/personal-best'
import { headlineBest } from '@/lib/headline-best'
import ExerciseChoiceView, { type ExerciseChoiceItem } from '@/components/kiosk/ExerciseChoiceView'
import type { Exercise } from '@/generated/prisma/client'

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
  let entries: (Omit<ExerciseChoiceItem, 'best'> & { exercise: Exercise })[] = []
  if (wholePlan) {
    entries = (await getTodaysPlanExercises()).map((p, i) => ({
      slot: i + 1,
      caption: p.isKey ? `תחנה ${p.stationNumber} · תרגיל חודש` : `תחנה ${p.stationNumber}`,
      exerciseId: p.exercise.id,
      exerciseName: p.exercise.name,
      exercise: p.exercise,
    }))
  }
  if (entries.length === 0) {
    entries = (await getTodaysKeyExercises()).map(({ slot, exercise }) => ({
      slot,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      exercise,
    }))
  }

  // Her record in each, today included (nothing excluded from history)
  const items = await Promise.all(
    entries.map(async ({ exercise, ...item }) => {
      const best = headlineBest(exercise, await getExerciseHistory(athleteId, exercise))
      return { ...item, best: best ? formatPerformance(best) : null }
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
