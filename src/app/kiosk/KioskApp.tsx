'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, ChevronRight, RotateCw, Search } from 'lucide-react'
import ExerciseSearch from '@/components/kiosk/ExerciseSearch'
import { tapPill } from '@/components/kiosk/tap-styles'
import AthletePicker, { type Athlete } from './AthletePicker'
import ExerciseChoiceView, { type ExerciseChoiceItem } from '@/components/kiosk/ExerciseChoiceView'
import KeyExerciseLogger, { type BackgroundSave } from '@/components/logging/KeyExerciseLogger'
import { startSession } from '@/components/logging/start-session'
import type { LoggerData } from '@/lib/logger-data'
import { formatPerformance } from '@/lib/equipment'
import { headlineBest } from '@/lib/headline-best'
import { levelStatus } from '@/lib/level-progress'

type Screen =
  | { kind: 'names' }
  | { kind: 'exercises'; athlete: Athlete }
  | { kind: 'search'; athlete: Athlete }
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
  // Today's workout, station by station (or the month exercises)
  exercises: ExerciseChoiceItem[]
  // Every exercise with equipment, for "תרגיל אחר"
  searchable: { id: string; name: string }[]
}

const LIVE_CHECK_MS = 60_000
const sameIds = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join()

// The whole kiosk on one screen: names → exercise → logger, without going
// back to the server between them. An athlete's data loads the moment she
// taps her name, saving happens in the background (with retry), and the
// name list stays loaded underneath, so every tap responds at once.
export default function KioskApp({ header, liveClassIds, exercises, searchable }: Props) {
  const [screen, setScreen] = useState<Screen>({ kind: 'names' })
  const [resetSignal, setResetSignal] = useState(0)
  const [athleteData, setAthleteData] = useState<Record<string, LoggerData[] | 'error'>>({})
  const [pending, setPending] = useState<PendingSave[]>([])
  const reloadWhenIdle = useRef(false)
  // Saves in flight, chained per athlete + exercise: an update right after
  // the first save must reach the server after it (and reuse its workout)
  const saveChains = useRef(new Map<string, Promise<void>>())

  // ── athlete data, fetched as soon as she taps her name ──
  const loadAthlete = useCallback((athleteId: string) => {
    // Her saves still on their way first, so the data shows them (and
    // opening that exercise again shows the day's set)
    const inFlight = [...saveChains.current]
      .filter(([key]) => key.startsWith(`${athleteId}:`))
      .map(([, chain]) => chain)
    Promise.all(inFlight)
      .then(() => fetch(`/api/kiosk/athletes/${athleteId}/today`))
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

  // An exercise picked from search isn't among the ones loaded ahead -
  // load it on its own when its screen opens
  const loadingExtra = useRef(new Set<string>())
  useEffect(() => {
    if (screen.kind !== 'logger') return
    const { athlete, exerciseId } = screen
    const data = athleteData[athlete.id]
    if (!Array.isArray(data) || data.some((e) => e.exerciseId === exerciseId)) return
    const key = `${athlete.id}:${exerciseId}`
    if (loadingExtra.current.has(key)) return
    loadingExtra.current.add(key)
    fetch(`/api/kiosk/athletes/${athlete.id}/exercises/${exerciseId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((extra: LoggerData) =>
        setAthleteData((prev) => {
          const list = prev[athlete.id]
          if (!Array.isArray(list) || list.some((e) => e.exerciseId === extra.exerciseId)) return prev
          return { ...prev, [athlete.id]: [...list, extra] }
        })
      )
      .catch(() => setAthleteData((prev) => ({ ...prev, [athlete.id]: 'error' })))
      .finally(() => loadingExtra.current.delete(key))
  }, [screen, athleteData])

  // ── background saving ──
  const sendNow = useCallback(async (item: PendingSave) => {
    try {
      // resumeToday: a save that follows another for the same exercise
      // finds the workout the first one created
      const sessionId =
        item.save.sessionId ?? (await startSession({ ...item.save.start, athleteId: item.athleteId }))
      const res = await fetch(`/api/sessions/${sessionId}/sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // A key exercise is one set: saving again replaces it
        body: JSON.stringify({ ...item.save.set, count: item.save.count, replace: true }),
      })
      if (!res.ok) throw new Error()
      // Done - along with any earlier failed save of the same exercise,
      // which this one replaced (retrying it would undo her update)
      const sameExercise = (p: PendingSave) =>
        p.athleteId === item.athleteId && p.save.start.exerciseId === item.save.start.exerciseId
      setPending((prev) => prev.filter((p) => p.key !== item.key && !(p.failed && sameExercise(p))))
    } catch {
      setPending((prev) => prev.map((p) => (p.key === item.key ? { ...p, failed: true } : p)))
    }
  }, [])

  const send = useCallback(
    (item: PendingSave) => {
      const chainKey = `${item.athleteId}:${item.save.start.exerciseId}`
      const chain = (saveChains.current.get(chainKey) ?? Promise.resolve()).then(() => sendNow(item))
      saveChains.current.set(chainKey, chain)
      chain.then(() => {
        if (saveChains.current.get(chainKey) === chain) saveChains.current.delete(chainKey)
      })
    },
    [sendNow]
  )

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
      // Remember it locally too, so going back to her exercises shows it as
      // done, and opening it again shows the day's set
      setAthleteData((prev) => {
        const data = prev[athlete.id]
        if (!Array.isArray(data)) return prev
        return {
          ...prev,
          [athlete.id]: data.map((e) =>
            e.exerciseId === save.start.exerciseId
              ? {
                  ...e,
                  initialSets: [
                    { setNumber: 1, weight: save.set.weight, reps: save.set.reps, volume: 0, bands: save.set.bands, equipment: save.set.equipment },
                  ],
                }
              : e
          ),
        }
      })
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
            liveClassIds={liveClassIds}
            onPick={pickAthlete}
            resetSignal={resetSignal}
          />
        </div>
      </div>

      {screen.kind === 'exercises' && (
        <ExerciseChoiceView
          athleteName={screen.athlete.name}
          items={withBest(exercises, athleteData[screen.athlete.id])}
          listTitle="תרגילים לבניית התקדמות"
          onPick={(exerciseId) => setScreen({ kind: 'logger', athlete: screen.athlete, exerciseId })}
          back={{ label: 'חזרה לבחירת מתאמנת', onClick: backToNames }}
          footer={
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setScreen({ kind: 'search', athlete: screen.athlete })}
                className={`${tapPill} text-base`}
              >
                <Search size={18} />
                תרגיל אחר
              </button>
            </div>
          }
        />
      )}

      {screen.kind === 'search' && (
        <div className="min-h-screen bg-background">
          <div className="max-w-xl mx-auto px-5 py-8 space-y-6">
            <button
              type="button"
              onClick={() => setScreen({ kind: 'exercises', athlete: screen.athlete })}
              className={`${tapPill} text-sm`}
            >
              <ChevronRight size={18} />
              חזרה לתוכנית של היום
            </button>
            <h1 className="text-2xl font-semibold text-center">איזה תרגיל?</h1>
            <ExerciseSearch
              exercises={searchable}
              onPick={(exerciseId) => setScreen({ kind: 'logger', athlete: screen.athlete, exerciseId })}
            />
          </div>
        </div>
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

// Her record in each exercise (from her loaded data, today's set included)
function withBest(
  items: ExerciseChoiceItem[],
  data: LoggerData[] | 'error' | undefined
): ExerciseChoiceItem[] {
  if (!Array.isArray(data)) return items
  return items.map((item) => {
    const e = data.find((d) => d.exerciseId === item.exerciseId)
    const best = e ? headlineBest(e.exercise, e.history, e.initialSets) : null
    const level = e ? levelStatus(e.exercise, e.benchmarks, best, e.bodyweightKg, e.ageYears) : null
    return {
      ...item,
      best: best ? formatPerformance(best) : null,
      level: level?.current ?? null,
      nextLevel: level?.next ? { label: level.next.label, target: formatPerformance(level.next.target), alternative: level.next.alternative && formatPerformance(level.next.alternative) } : null,
    }
  })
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
