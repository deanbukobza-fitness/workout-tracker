'use client'

import { useState, useCallback, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import ConfettiCannon from '@/components/shared/ConfettiCannon'
import YouTubeEmbed from '@/components/shared/YouTubeEmbed'
import type { ExerciseHistory } from '@/lib/personal-best'
import { assignLevel, getEncouragementMessage, type BenchmarkData } from '@/lib/level-utils'
import { getSetEncouragement } from '@/lib/encouragement'
import { ChevronDown, ChevronUp, ChevronRight, Trophy, Check } from 'lucide-react'
import SetInput, { bestFor, initialEntry } from '@/components/logging/SetInput'
import {
  equipmentShortLabel,
  formatPerformance,
  kindOf,
  snapWeight,
  type Equipment,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

const TOTAL_SETS = 3

interface SetData {
  setNumber: number
  weight: number
  reps: number
  volume: number
  bands: string[]
  equipment: Equipment | null
}

interface Props {
  sessionId: string
  exerciseName: string
  exercise: ExerciseEquipment
  history: ExerciseHistory
  youtubeUrl?: string | null
  benchmarks: BenchmarkData[]
  bodyweightKg: number | null
  ageYears: number | null
  initialSets: SetData[]
  initialEstimated1RM: number
  finishHref?: string
  backHref?: string
  // Kiosk only: go back to the name list on its own this many seconds after
  // the last set, so the next athlete doesn't have to
  autoReturnSeconds?: number
}

export default function KeyExerciseLogger({
  sessionId,
  exerciseName,
  exercise,
  history,
  youtubeUrl,
  benchmarks,
  bodyweightKg,
  ageYears,
  initialSets,
  initialEstimated1RM,
  finishHref = '/dashboard',
  backHref,
  autoReturnSeconds,
}: Props) {
  const router = useRouter()
  const [sets, setSets] = useState<SetData[]>(initialSets)
  // Starts on the equipment she used last time, at her best with it - so
  // most of the time she only confirms or nudges it. A session she already
  // started today picks up from her last set.
  const [entry, setEntry] = useState<SetPerformance>(() => {
    const last = initialSets[initialSets.length - 1]
    if (last && (last.equipment === null ? exercise.equipment.length === 0 : exercise.equipment.includes(last.equipment))) {
      return { equipment: last.equipment, weight: last.weight, reps: last.reps, bands: last.bands }
    }
    return initialEntry(exercise, history)
  })
  const { equipment } = entry
  const kind = kindOf(equipment)
  const personalBest = bestFor(exercise, history, entry)
  // With a separate record per equipment, say which one the record is for
  const perEquipment = exercise.equipment.length > 1 && !(kind === 'WEIGHT' && exercise.compareByTotal)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [estimated1RM, setEstimated1RM] = useState(initialEstimated1RM)
  const [isRepMaxPR, setIsRepMaxPR] = useState(false)
  const [isVolumePR, setIsVolumePR] = useState(false)

  const finished = sets.length >= TOTAL_SETS
  const remaining = TOTAL_SETS - sets.length
  const [secondsLeft, setSecondsLeft] = useState(autoReturnSeconds ?? 0)

  useEffect(() => {
    if (!finished || !autoReturnSeconds) return
    if (secondsLeft <= 0) {
      router.push(finishHref)
      return
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [finished, autoReturnSeconds, secondsLeft, finishHref, router])

  const level = useMemo(
    // Levels are kg thresholds for the exercise's main equipment, so they only
    // mean something for weighted work done with it
    () =>
      finished && kind === 'WEIGHT' && (equipment ?? null) === (exercise.equipment[0] ?? null)
        ? assignLevel(estimated1RM, benchmarks, bodyweightKg, ageYears)
        : null,
    [finished, kind, equipment, exercise.equipment, estimated1RM, benchmarks, bodyweightKg, ageYears]
  )

  // Saves `count` identical sets - all the remaining ones by default, since
  // most athletes do every set at the same weight
  const saveSets = useCallback(async (count: number) => {
    if (loading || finished) return
    const set = { ...entry, weight: kind === 'WEIGHT' ? snapWeight(equipment, entry.weight) : 0 }
    if (set.reps <= 0 || (kind === 'WEIGHT' && set.weight <= 0)) return
    if (kind === 'BAND' && set.bands.length === 0) {
      setError('בחרי גומייה')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}/sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...set, count }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'השמירה נכשלה, נסי שוב')
        return
      }

      setSets((prev) => [
        ...prev,
        ...(data.sets as SetData[]).map((s) => ({
          setNumber: s.setNumber,
          weight: s.weight,
          reps: s.reps,
          volume: s.volume,
          bands: s.bands,
          equipment: s.equipment,
        })),
      ])
      setEstimated1RM(data.session.estimated1RM)
      setIsRepMaxPR(data.session.isRepMaxPR)
      setIsVolumePR(data.session.isVolumePR)
      setToast(getSetEncouragement())
      setTimeout(() => setToast(null), 1800)
    } finally {
      setLoading(false)
    }
  }, [loading, entry, kind, equipment, finished, sessionId])


  if (finished) {
    return (
      <div className="w-full max-w-xl mx-auto px-5 pt-10 pb-6 space-y-5 text-center">
        <ConfettiCannon fire={isRepMaxPR} />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <Check size={26} strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">{exerciseName}</h1>
          <p className="text-muted-foreground mt-1">סיימת את 3 הסטים</p>
        </div>

        {isRepMaxPR && (
          <div className="rounded-2xl border border-pr/40 bg-pr-soft p-5">
            <Trophy size={22} strokeWidth={1.75} className="mx-auto mb-2 text-pr" />
            <div className="font-semibold text-pr-foreground">שיא אישי חדש</div>
          </div>
        )}

        {isVolumePR && (
          <div className="rounded-xl bg-secondary p-3 text-sm text-secondary-foreground flex items-center justify-center gap-2">
            <Trophy size={15} className="text-pr" />
            גם נפח האימון הכי גבוה שלך בתרגיל הזה
          </div>
        )}

        {level && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="text-xs text-muted-foreground mb-1.5">הרמה שלך בתרגיל הזה</div>
            <div className="text-xl font-semibold text-primary">{level.label}</div>
            <p className="text-sm text-muted-foreground mt-2">{getEncouragementMessage(level.label)}</p>
          </div>
        )}

        <Button size="lg" onClick={() => router.push(finishHref)} className="w-full">
          סיימתי
        </Button>
        {autoReturnSeconds ? (
          <p className="text-sm text-muted-foreground">חוזרים למסך הראשי בעוד {secondsLeft} שניות</p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="w-full max-w-xl mx-auto px-5 pt-8 pb-6 space-y-6">
      {backHref && (
        <Link
          href={backHref}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronRight size={16} />
          חזרה
        </Link>
      )}

      <div className="text-center">
        <h1 className="text-2xl font-semibold">{exerciseName}</h1>
        <div className="mt-4 flex items-center justify-center gap-2">
          {Array.from({ length: TOTAL_SETS }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 w-10 rounded-full transition-colors ${
                i < sets.length ? 'bg-primary' : i === sets.length ? 'bg-primary/40' : 'bg-border'
              }`}
            />
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          סט {sets.length + 1} מתוך {TOTAL_SETS}
        </p>
      </div>

      {personalBest ? (
        <div className="rounded-2xl border border-pr/40 bg-pr-soft px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Trophy size={13} className="text-pr" />
            {perEquipment && equipment
              ? `השיא שלך עם ${equipmentShortLabel(equipment)}`
              : 'השיא שלך בתרגיל הזה'}
          </div>
          <div className="text-2xl font-semibold text-pr-foreground tabular-nums">
            {formatPerformance(personalBest)}
          </div>
          {/* Comparing by total load, the record may be from other equipment */}
          {personalBest.equipment && personalBest.equipment !== equipment && (
            <div className="text-sm text-pr-foreground mt-0.5">
              עם {equipmentShortLabel(personalBest.equipment)}
            </div>
          )}
          <div className="text-xs text-muted-foreground mt-1">{personalBest.date}</div>
        </div>
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          {perEquipment && Object.keys(history.bests).length > 0
            ? 'פעם ראשונה עם הציוד הזה — בהצלחה!'
            : 'פעם ראשונה בתרגיל הזה — בהצלחה!'}
        </p>
      )}

      {youtubeUrl && (
        <div>
          <button
            className="flex items-center gap-2 text-sm text-primary font-medium mx-auto"
            onClick={() => setShowVideo((v) => !v)}
          >
            {showVideo ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {showVideo ? 'הסתר סרטון' : 'הצג סרטון הדגמה'}
          </button>
          {showVideo && <YouTubeEmbed url={youtubeUrl} className="mt-2" />}
        </div>
      )}

      {toast && (
        <div className="rounded-xl bg-success-soft text-success text-center font-medium py-3 animate-in fade-in duration-300">
          {toast}
        </div>
      )}

      <SetInput
        exercise={exercise}
        history={history}
        value={entry}
        onChange={(next) => {
          setEntry(next)
          setError(null)
        }}
      />

      {error && <p className="text-center text-sm text-destructive">{error}</p>}

      <div className="space-y-2">
        <Button
          size="lg"
          onClick={() => saveSets(remaining)}
          disabled={loading}
          className="w-full h-14 text-base"
        >
          {loading ? 'שומרת...' : remaining > 1 ? `שמרי ${remaining} סטים` : 'שמרי סט'}
        </Button>
        {/* The rare case: sets weren't all the same - save them one by one */}
        {remaining > 1 && (
          <button
            type="button"
            onClick={() => saveSets(1)}
            disabled={loading}
            className="block w-full py-2 text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
          >
            הסטים לא היו זהים? שמרי סט אחד
          </button>
        )}
      </div>
    </div>
  )
}
