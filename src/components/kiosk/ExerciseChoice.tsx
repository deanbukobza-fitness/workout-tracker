import type { ReactNode } from 'react'
import { getTodaysExerciseList, getTodaysKeyExercises, type ListedExercise } from '@/lib/key-exercises'
import { formatPerformance } from '@/lib/equipment'
import { getExerciseHistory } from '@/lib/personal-best'
import { headlineBest } from '@/lib/headline-best'
import { levelStatus } from '@/lib/level-progress'
import { prisma } from '@/lib/prisma'
import { ageFromBirthDate } from '@/lib/date-utils'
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

  // For her level: her bodyweight/age and each exercise's thresholds
  const [athlete, benchmarks] = await Promise.all([
    prisma.user.findUnique({ where: { id: athleteId }, select: { bodyweightKg: true, birthDate: true } }),
    prisma.benchmark.findMany({
      where: { exerciseId: { in: entries.map((e) => e.exercise.id) } },
      include: { points: true, agePoints: true },
    }),
  ])
  const ageYears = athlete?.birthDate ? ageFromBirthDate(athlete.birthDate) : null

  // Her record in each, today included (nothing excluded from history)
  const items = await Promise.all(
    entries.map(async ({ slot, caption, exercise }) => {
      const best = headlineBest(exercise, await getExerciseHistory(athleteId, exercise))
      const level = levelStatus(
        exercise,
        benchmarks.filter((b) => b.exerciseId === exercise.id),
        best,
        athlete?.bodyweightKg,
        ageYears
      )
      return {
        slot,
        caption,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        best: best ? formatPerformance(best) : null,
        level: level?.current ?? null,
        nextLevel: level?.next ? { label: level.next.label, target: formatPerformance(level.next.target), alternative: level.next.alternative && formatPerformance(level.next.alternative) } : null,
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
