// Starting a workout lazily: the loggers open without one and create it on
// the first save, so an exercise screen opened and left never leaves an
// empty workout behind (see POST /api/sessions)

export interface StartSession {
  exerciseId: string
  // The athlete it's for, when logging on her behalf (kiosk / phone)
  athleteId?: string
  // Key exercises: continue today's workout if one already exists
  resumeToday?: boolean
}

export async function startSession(start: StartSession): Promise<string> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(start),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || typeof data.id !== 'string') throw new Error(data.error ?? 'השמירה נכשלה, נסי שוב')
  return data.id
}
