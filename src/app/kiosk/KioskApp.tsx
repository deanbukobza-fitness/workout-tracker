'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import AthletePicker, { type Athlete } from './AthletePicker'
import ExerciseChoiceView, { type ExerciseChoiceItem } from '@/components/kiosk/ExerciseChoiceView'
import KeyExerciseLogger, { type BackgroundSave } from '@/components/logging/KeyExerciseLogger'
import { startSession } from '@/components/logging/start-session'
import type { LoggerData } from '@/lib/logger-data'

type Screen =
  | { kind: 'names' }
  | { kind: 'exercises'; athlete: Athlete }
  | { kind: 'logger'; athlete: Athlete; exerciseId: string }

interface PendingSave {
  key: string
  athleteId: string
  athleteName: string
  exerciseName: string
  save: BackgroundSave
  failed: boolean
}

interface Props {
  // Server-rendered parts of the names screen (logo, class, QR code)
  header: ReactNode
  liveClassIds: number[]
  keyExercises: ExerciseChoiceItem[]
}

const LIVE_CHECK_MS = 60_000
const sameIds = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join()

// The whole kiosk on one screen: names → exercise → logger, without going
// back to the server between them. An athlete's data loads the moment she
// taps her name, saving happens in the background (with retry), and the
// name list stays loaded underneath, so every tap responds at once.
export default function KioskApp({ header, liveClassIds, keyExercises }: Props) {
  const [screen, setScreen] = useState<Screen>({ kind: 'names' })
  const [resetSignal, setResetSignal] = useState(0)
  const [athleteData, setAthleteData] = useState<Record<string, LoggerData[] | 'error'>>({})
  const [pending, setPending] = useState<PendingSave[]>([])
  const reloadWhenIdle = useRef(false)

  // ── athlete data, fetched as soon as she taps her name ──
  const loadAthlete = useCallback((athleteId: string) => {
    fetch(`/api/kiosk/athletes/${athleteId}/today`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setAthleteData((prev) => ({ ...prev, [athleteId]: data.exercises })))
      .catch(() => setAthleteData((prev) => ({ ...prev, [athleteId]: 'error' })))
  }, [])

  const pickAthlete = useCallback(
    (athlete: Athlete) => {
      setScreen({ kind: 'exercises', athlete })
      // Always fresh - another device may have logged for her since
      setAthleteData((prev) => {
        const next = { ...prev }
        delete next[athlete.id]
        return next
      })
      loadAthlete(athlete.id)
    },
    [loadAthlete]
  )

  const backToNames = useCallback(() => {
    if (reloadWhenIdle.current) {
      window.location.reload()
      return
    }
    setScreen({ kind: 'names' })
    setResetSignal((n) => n + 1)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen])

  // ── background saving ──
  const send = useCallback(async (item: PendingSave) => {
    try {
      const sessionId =
        item.save.sessionId ?? (await startSession({ ...item.save.start, athleteId: item.athleteId }))
      const res = await fetch(`/api/sessions/${sessionId}/sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item.save.set, count: item.save.count }),
      })
      if (!res.ok) throw new Error()
      setPending((prev) => prev.filter((p) => p.key !== item.key))
    } catch {
      setPending((prev) => prev.map((p) => (p.key === item.key ? { ...p, failed: true } : p)))
    }
  }, [])

  const handleSave = useCallback(
    (athlete: Athlete, exerciseName: string, save: BackgroundSave) => {
      const item: PendingSave = {
        key: `${athlete.id}:${Date.now()}`,
        athleteId: athlete.id,
        athleteName: athlete.name,
        exerciseName,
        save,
        failed: false,
      }
      setPending((prev) => [...prev, item])
      send(item)
    },
    [send]
  )

  const retry = useCallback(
    (item: PendingSave) => {
      setPending((prev) => prev.map((p) => (p.key === item.key ? { ...p, failed: false } : p)))
      send({ ...item, failed: false })
    },
    [send]
  )

  // ── which class is live: refresh names/QR when it changes; keeps the
  // database awake during a class (see /api/kiosk/live) ──
  const screenRef = useRef(screen)
  screenRef.current = screen
  const pendingRef = useRef(pending)
  pendingRef.current = pending
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/kiosk/live')
        if (!res.ok) return
        const { classIds } = (await res.json()) as { classIds: number[] }
        if (sameIds(classIds, liveClassIds)) return
        // Never interrupt someone mid-entry or drop an unsent save
        if (screenRef.current.kind === 'names' && pendingRef.current.length === 0) {
          window.location.reload()
        } else {
          reloadWhenIdle.current = true
        }
      } catch {
        // offline for a moment - try again next minute
      }
    }, LIVE_CHECK_MS)
    return () => clearInterval(timer)
  }, [liveClassIds])

  const failed = pending.filter((p) => p.failed)

  return (
    <>
      {/* Names: always mounted (hidden while away), so coming back is instant */}
      <div className={screen.kind === 'names' ? 'min-h-screen bg-background px-6 py-10' : 'hidden'}>
        <div className="max-w-3xl mx-auto space-y-6">
          {failed.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-2xl border-2 border-destructive/40 bg-destructive-soft p-4"
            >
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle size={20} />
                <span className="font-medium">
                  השמירה של {item.athleteName} ({item.exerciseName}) לא הצליחה
                </span>
              </div>
              <button
                type="button"
                onClick={() => retry(item)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-destructive px-4 py-2 font-semibold text-white active:translate-y-px"
              >
                <RotateCw size={16} />
                נסי שוב
              </button>
            </div>
          ))}

          {header}

          <AthletePicker
            liveClassId={liveClassIds.length === 1 ? liveClassIds[0] : null}
            onPick={pickAthlete}
            resetSignal={resetSignal}
          />
        </div>
      </div>

      {screen.kind === 'exercises' && (
        <ExerciseChoiceView
          athleteName={screen.athlete.name}
          items={keyExercises}
          onPick={(exerciseId) => setScreen({ kind: 'logger', athlete: screen.athlete, exerciseId })}
          back={{ label: 'חזרה לבחירת מתאמנת', onClick: backToNames }}
        />
      )}

      {screen.kind === 'logger' && (
        <LoggerScreen
          screen={screen}
          data={athleteData[screen.athlete.id]}
          onRetryLoad={() => loadAthlete(screen.athlete.id)}
          onBack={() => setScreen({ kind: 'exercises', athlete: screen.athlete })}
          onFinish={backToNames}
          onSave={handleSave}
        />
      )}
    </>
  )
}

function LoggerScreen({
  screen,
  data,
  onRetryLoad,
  onBack,
  onFinish,
  onSave,
}: {
  screen: { athlete: Athlete; exerciseId: string }
  data: LoggerData[] | 'error' | undefined
  onRetryLoad: () => void
  onBack: () => void
  onFinish: () => void
  onSave: (athlete: Athlete, exerciseName: string, save: BackgroundSave) => void
}) {
  if (data === 'error') {
    return (
      <div className="min-h-screen bg-background px-5 py-16 text-center space-y-4">
        <p className="text-lg">לא הצלחנו לטעון את הנתונים</p>
        <button
          type="button"
          onClick={onRetryLoad}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          נסי שוב
        </button>
      </div>
    )
  }
  const exercise = data?.find((e) => e.exerciseId === screen.exerciseId)
  if (!exercise) {
    // Almost never seen: the data loads while she picks the exercise
    return <p className="min-h-screen bg-background py-16 text-center text-muted-foreground">טוענת…</p>
  }
  return (
    <KeyExerciseLogger
      // A fresh logger for each athlete and exercise
      key={`${screen.athlete.id}:${screen.exerciseId}`}
      {...exercise}
      start={{ exerciseId: screen.exerciseId, athleteId: screen.athlete.id, resumeToday: true }}
      onBack={onBack}
      onFinish={onFinish}
      onSave={(save) => onSave(screen.athlete, exercise.exerciseName, save)}
      autoReturnSeconds={2}
    />
  )
}
