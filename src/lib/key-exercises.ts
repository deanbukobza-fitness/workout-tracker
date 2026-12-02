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
// falls back to this month's 4 slots, picked manually by an admin. Used by
// the kiosk, the dashboard and the exercise picker so "what's key today"
// agrees everywhere.
//
// Today's exercises are normally pulled by the nightly cron (or the admin's
// "סנכרן עכשיו" button). If neither has run today, the first page load
// pulls them itself, so the kiosk never shows the monthly fallback just
// because the nightly run didn't happen.
export async function getTodaysKeyExercises(): Promise<KeyExerciseSlot[]> {
  const daily = await getDailyKeyExercises()
  if (daily.length > 0) return daily

  if (Date.now() - lastOnDemandSyncAt > ON_DEMAND_SYNC_INTERVAL_MS) {
    lastOnDemandSyncAt = Date.now()
    try {
      // Never throws for expected outcomes (no workout today, workout-builder
      // down, unmatched exercise) - it returns a status. A concurrent run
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
