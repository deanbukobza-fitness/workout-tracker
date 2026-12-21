import { prisma } from '@/lib/prisma'
import { ensureDefaultBenchmarks } from '@/lib/benchmark-levels'
import { planEntriesFromWorkout, type BuilderWorkout } from '@/lib/workout-plan'

interface TodayMonthlyExerciseItem {
  plan_id: number
  plan_label: string
  workout_id: number
  workout_label: string | null
  slot1_exercise_id: number
  slot1_exercise_name: string
  slot2_exercise_id: number
  slot2_exercise_name: string
}

interface TodayMonthlyExercisesResponse {
  date: string
  items: TodayMonthlyExerciseItem[]
}

export interface DailySyncResult {
  status: number
  body: Record<string, unknown>
}

async function loginToWorkoutBuilder(baseUrl: string, email: string, password: string) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: email, password }),
  })
  if (!res.ok) {
    throw new Error(`התחברות ל-workout-builder נכשלה (${res.status})`)
  }
  const data = await res.json()
  return data.access_token as string
}

// Pulls today's scheduled workout plan from workout-builder and, if exactly
// one is scheduled, replaces today's DailyKeyExercise rows with its 2 key
// exercises (adding any exercise it doesn't know yet), and today's
// DailyPlanExercise rows with the whole workout. Run by the nightly cron.
export async function runDailySync(): Promise<DailySyncResult> {
  const baseUrl = process.env.WORKOUT_BUILDER_API_URL
  const email = process.env.WORKOUT_BUILDER_SYNC_EMAIL
  const password = process.env.WORKOUT_BUILDER_SYNC_PASSWORD
  if (!baseUrl || !email || !password) {
    return {
      status: 500,
      body: { error: 'חסרים משתני סביבה: WORKOUT_BUILDER_API_URL / _SYNC_EMAIL / _SYNC_PASSWORD' },
    }
  }

  let token: string
  try {
    token = await loginToWorkoutBuilder(baseUrl, email, password)
  } catch (err) {
    return { status: 502, body: { error: (err as Error).message } }
  }

  const res = await fetch(`${baseUrl}/month-plans/today-monthly-exercises`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    return {
      status: 502,
      body: { error: `שליפת תרגילי היום מ-workout-builder נכשלה (${res.status})` },
    }
  }
  const data: TodayMonthlyExercisesResponse = await res.json()

  if (data.items.length === 0) {
    return {
      status: 200,
      body: { date: data.date, synced: false, message: 'לא נמצא אימון מתוזמן להיום ב-workout-builder' },
    }
  }
  if (data.items.length > 1) {
    return {
      status: 409,
      body: {
        error: 'נמצאו כמה תוכניות עם אימון להיום בו-זמנית - נדרשת בחירה ידנית',
        plans: data.items.map((i) => ({ plan_id: i.plan_id, plan_label: i.plan_label })),
      },
    }
  }

  const item = data.items[0]
  const externalIds = [item.slot1_exercise_id, item.slot2_exercise_id]
  const names = new Map([
    [item.slot1_exercise_id, item.slot1_exercise_name],
    [item.slot2_exercise_id, item.slot2_exercise_name],
  ])
  const exercises = await prisma.exercise.findMany({ where: { externalId: { in: externalIds } } })
  const byExternalId = new Map(exercises.map((e) => [e.externalId, e]))

  // An exercise new to us (or one hidden earlier): brought in / shown again
  // on its own, so the day's exercises never wait for a manual catalog sync
  for (const externalId of externalIds) {
    const known = byExternalId.get(externalId)
    if (known?.isActive) continue
    const exercise = await prisma.exercise.upsert({
      where: { externalId },
      update: { isActive: true },
      create: { name: names.get(externalId) ?? `תרגיל ${externalId}`, externalId, isActive: true },
    })
    await ensureDefaultBenchmarks(exercise.id)
    byExternalId.set(externalId, exercise)
  }

  const date = new Date(data.date)
  const slot1Exercise = byExternalId.get(item.slot1_exercise_id)!
  const slot2Exercise = byExternalId.get(item.slot2_exercise_id)!

  await prisma.$transaction([
    prisma.dailyKeyExercise.deleteMany({ where: { date } }),
    prisma.dailyKeyExercise.create({
      data: { date, slot: 1, exerciseId: slot1Exercise.id },
    }),
    prisma.dailyKeyExercise.create({
      data: { date, slot: 2, exerciseId: slot2Exercise.id },
    }),
  ])

  // The whole workout - for phones. Its failure doesn't undo the key
  // exercises above, which the kiosk depends on.
  let planExercises: number | string
  try {
    planExercises = await syncDayPlan(baseUrl, token, item.workout_id, date)
  } catch (err) {
    planExercises = (err as Error).message
  }

  return {
    status: 200,
    body: {
      date: data.date,
      synced: true,
      plan_label: item.plan_label,
      workout_label: item.workout_label,
      exercises: [slot1Exercise.name, slot2Exercise.name],
      plan_exercises: planExercises,
    },
  }
}

// Replaces the day's DailyPlanExercise rows with the workout's exercises.
// An exercise new to us is added (so the admin sees it under "בלי ציוד" and
// can give it equipment); one the admin hid stays hidden.
async function syncDayPlan(baseUrl: string, token: string, workoutId: number, date: Date) {
  const res = await fetch(`${baseUrl}/workouts/${workoutId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`שליפת האימון מ-workout-builder נכשלה (${res.status})`)
  const entries = planEntriesFromWorkout((await res.json()) as BuilderWorkout)

  const known = await prisma.exercise.findMany({
    where: { externalId: { in: entries.map((e) => e.externalId) } },
    select: { id: true, externalId: true },
  })
  const idByExternal = new Map(known.map((e) => [e.externalId!, e.id]))
  for (const entry of entries) {
    if (idByExternal.has(entry.externalId)) continue
    const created = await prisma.exercise.upsert({
      where: { externalId: entry.externalId },
      update: {},
      create: { name: entry.name, externalId: entry.externalId, isActive: true },
    })
    await ensureDefaultBenchmarks(created.id)
    idByExternal.set(entry.externalId, created.id)
  }

  await prisma.$transaction([
    prisma.dailyPlanExercise.deleteMany({ where: { date } }),
    prisma.dailyPlanExercise.createMany({
      data: entries.map((e) => ({
        date,
        position: e.position,
        stationNumber: e.stationNumber,
        exerciseId: idByExternal.get(e.externalId)!,
      })),
    }),
  ])
  return entries.length
}
