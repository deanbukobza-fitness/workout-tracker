import { prisma } from '@/lib/prisma'
import { currentMonthKey, todayDateOnly } from '@/lib/date-utils'
import { runDailySync } from '@/lib/sync-daily-exercises'
import type { Exercise } from '@/generated/prisma/client'

export interface KeyExerciseSlot {
  slot: number
  exercise: Exercise
}

// How often a page load may pull today's exercises from workout-builder when
// they're missing - so a day with no scheduled workout doesn't log in to
// workout-builder on every kiosk page load
const ON_DEMAND_SYNC_INTERVAL_MS = 10 * 60 * 1000
let lastOnDemandSyncAt = 0

function getDailyKeyExercises(): Promise<KeyExerciseSlot[]> {
  return prisma.dailyKeyExercise.findMany({
    where: { date: todayDateOnly() },
    include: { exercise: true },
    orderBy: { slot: 'asc' },
  })
}

// Today's 2 key exercises from the workout-builder plan calendar; otherwise
// falls back to this month's 4 slots, as last picked by an admin. Used by
// the kiosk, the dashboard and the exercise picker so "what's key today"
// agrees everywhere.
//
// Today's exercises are normally pulled by the nightly cron. If it hasn't
// run today, the first page load
// pulls them itself, so the kiosk never shows the monthly fallback just
// because the nightly run didn't happen.
export async function getTodaysKeyExercises(): Promise<KeyExerciseSlot[]> {
  const daily = await getDailyKeyExercises()
  if (daily.length > 0) return daily

  if (Date.now() - lastOnDemandSyncAt > ON_DEMAND_SYNC_INTERVAL_MS) {
    lastOnDemandSyncAt = Date.now()
    try {
      // Never throws for expected outcomes (no workout today, workout-builder
      // down) - it returns a status. A concurrent run
      // hitting the (date, slot) unique constraint does throw, harmlessly.
      const result = await runDailySync()
      if (result.status === 200) {
        const synced = await getDailyKeyExercises()
        if (synced.length > 0) return synced
      }
    } catch {
      // fall through to the monthly exercises
    }
  }

  return prisma.monthlyKeyExercise.findMany({
    where: { monthKey: currentMonthKey() },
    include: { exercise: true },
    orderBy: { slot: 'asc' },
  })
}

export interface PlanExercise {
  stationNumber: number
  exercise: Exercise
  // One of the day's 2 month exercises
  isKey: boolean
}

let lastPlanSyncAt = 0

function getDailyPlan() {
  return prisma.dailyPlanExercise.findMany({
    where: { date: todayDateOnly() },
    include: { exercise: true },
    orderBy: { position: 'asc' },
  })
}

// Today's workout for phones, station by station: only exercises that are
// active and have equipment - the ones she can progress in (abs and the like
// have none). Pulled by the nightly sync; if it's missing, the first request
// pulls it, at most every ON_DEMAND_SYNC_INTERVAL_MS. Empty on a day with no
// workout in the plan calendar.
export async function getTodaysPlanExercises(): Promise<PlanExercise[]> {
  let plan = await getDailyPlan()
  if (plan.length === 0 && Date.now() - lastPlanSyncAt > ON_DEMAND_SYNC_INTERVAL_MS) {
    lastPlanSyncAt = Date.now()
    try {
      if ((await runDailySync()).status === 200) plan = await getDailyPlan()
    } catch {
      // no plan today - phones fall back to the month exercises
    }
  }
  const keyIds = new Set((await getTodaysKeyExercises()).map((k) => k.exercise.id))
  return plan
    .filter((p) => p.exercise.isActive && p.exercise.equipment.length > 0)
    .map((p) => ({ stationNumber: p.stationNumber, exercise: p.exercise, isKey: keyIds.has(p.exercise.id) }))
}

export interface ListedExercise {
  slot: number
  // "תחנה 3" / "תחנה 3 · תרגיל חודש" - none for the month-exercise fallback
  caption?: string
  exercise: Exercise
}

// What an athlete chooses from (kiosk and phone): today's workout station by
// station, or - with no workout in the plan calendar today - the month
// exercises
export async function getTodaysExerciseList(): Promise<ListedExercise[]> {
  const plan = await getTodaysPlanExercises()
  if (plan.length > 0) {
    return plan.map((p, i) => ({
      slot: i + 1,
      caption: p.isKey ? `תחנה ${p.stationNumber} · תרגיל חודש` : `תחנה ${p.stationNumber}`,
      exercise: p.exercise,
    }))
  }
  return (await getTodaysKeyExercises()).map(({ slot, exercise }) => ({ slot, exercise }))
}

// Every exercise she can progress in (active, with equipment), for search
export function getSearchableExercises() {
  return prisma.exercise.findMany({
    where: { isActive: true, NOT: { equipment: { isEmpty: true } } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })
}
