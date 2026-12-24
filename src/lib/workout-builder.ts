// workout-builder (the plan builder) API: login and the exercise library.
// Credentials come from WORKOUT_BUILDER_API_URL / _SYNC_EMAIL / _SYNC_PASSWORD.

export async function loginToWorkoutBuilder(baseUrl: string, email: string, password: string) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: email, password }),
  })
  if (!res.ok) {
    throw new Error(`התחברות לתוכנת הבנייה נכשלה (${res.status})`)
  }
  const data = await res.json()
  return data.access_token as string
}

export interface BuilderExercise {
  id: number
  name: string
}

// The active exercises in workout-builder's library, by name
export async function listBuilderExercises(): Promise<BuilderExercise[]> {
  const baseUrl = process.env.WORKOUT_BUILDER_API_URL
  const email = process.env.WORKOUT_BUILDER_SYNC_EMAIL
  const password = process.env.WORKOUT_BUILDER_SYNC_PASSWORD
  if (!baseUrl || !email || !password) {
    throw new Error('חסרים משתני סביבה של תוכנת הבנייה')
  }
  const token = await loginToWorkoutBuilder(baseUrl, email, password)
  const res = await fetch(`${baseUrl}/exercises`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`שליפת התרגילים מתוכנת הבנייה נכשלה (${res.status})`)
  const data: { id: number; name: string }[] = await res.json()
  return data.map((e) => ({ id: e.id, name: e.name }))
}
