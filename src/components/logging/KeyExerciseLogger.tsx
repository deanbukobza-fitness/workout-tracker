'use client'

import { useState, useCallback, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import ConfettiCannon from '@/components/shared/ConfettiCannon'
import YouTubeEmbed from '@/components/shared/YouTubeEmbed'
import type { ExerciseHistory } from '@/lib/personal-best'
import { assignLevel, getEncouragementMessage, SHOW_LEVELS, type BenchmarkData } from '@/lib/level-utils'
import { getSetEncouragement } from '@/lib/encouragement'
import { ChevronDown, ChevronUp, ChevronRight, Trophy, Check, Pencil } from 'lucide-react'
import SetInput, { bestFor, initialEntry } from '@/components/logging/SetInput'
import { startSession, type StartSession } from '@/components/logging/start-session'
import { bestWithToday } from '@/lib/headline-best'
import { levelStatus } from '@/lib/level-progress'
import { tapPill } from '@/components/kiosk/tap-styles'
import {
  equipmentShortLabel,
  formatPerformance,
  formatTotal,
  kindOf,
  setScore,
  snapWeight,
  type Equipment,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

// Key exercises are logged as a single set: her strongest of the day
const TOTAL_SETS = 1

interface SetData {
  setNumber: number
  weight: number
  reps: number
  volume: number
  bands: string[]
  equipment: Equipment | null
}

interface Props {
  // Today's workout if she already started one; otherwise it's created on
  // the first save, from `start`
  sessionId: string | null
  start: StartSession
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
  // the set is saved, so the next athlete doesn't have to (a little longer
  // when it's a new record, so the celebration is seen)
  autoReturnSeconds?: number
  // In-app use (the kiosk's single screen) instead of navigating to
  // backHref / finishHref
  onBack?: () => void
  onFinish?: () => void
  // Background saving: when given, saving doesn't wait for the server - the
  // set shows as saved at once (a new record is worked out here from her
  // history) and the caller sends it, retrying if it fails
  onSave?: (save: BackgroundSave) => void
}

export interface BackgroundSave {
  set: SetPerformance
  count: number
  sessionId: string | null
  start: StartSession
}

export default function KeyExerciseLogger({
  sessionId: initialSessionId,
  start,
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
  onBack,
  onFinish,
  onSave,
}: Props) {
  const router = useRouter()
  const [sets, setSets] = useState<SetData[]>(initialSets)
  const [sessionId, setSessionId] = useState(initialSessionId)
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
  // Her record for what's selected, today's set included (shown above);
  // the record to beat for a new record is `bestFor`, without today
  const personalBest = bestWithToday(exercise, history, entry, sets)
  // Her level and the set that takes her to the next one (real levels only)
  const levels = levelStatus(exercise, benchmarks, personalBest, bodyweightKg, ageYears)
  // With a separate record per equipment, say which one the record is for
  const perEquipment = exercise.equipment.length > 1 && !(kind === 'WEIGHT' && exercise.compareByTotal)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [estimated1RM, setEstimated1RM] = useState(initialEstimated1RM)
  const [isRepMaxPR, setIsRepMaxPR] = useState(false)
  // Updating the day's set: opening an exercise she already logged today
  // starts here (showing that set next to her record), and so does "עריכת
  // הסט" after saving. Saving again replaces the set (see `replace` in the
  // sets API).
  const [editing, setEditing] = useState(initialSets.length > 0)
  const saved = sets[sets.length - 1]

  const finished = sets.length >= TOTAL_SETS && !editing
  const remaining = editing ? TOTAL_SETS : TOTAL_SETS - sets.length
  const finish = useCallback(
    () => (onFinish ? onFinish() : router.push(finishHref)),
    [onFinish, router, finishHref]
  )
  useEffect(() => {
    if (!finished || !autoReturnSeconds) return
    const seconds = isRepMaxPR ? Math.max(autoReturnSeconds, 4) : autoReturnSeconds
    const timer = setTimeout(finish, seconds * 1000)
    return () => clearTimeout(timer)
  }, [finished, autoReturnSeconds, isRepMaxPR, finish])

  const level = useMemo(
    // Levels are kg thresholds for the exercise's main equipment, so they only
    // mean something for weighted work done with it
    () =>
      SHOW_LEVELS && finished && kind === 'WEIGHT' && (equipment ?? null) === (exercise.equipment[0] ?? null)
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

    if (onSave) {
      // Show it as saved right away; the caller sends it in the background.
      // Same record rule as the server: beating her best in this record
      // group, or the first time ever in it.
      const best = bestFor(exercise, history, set)
      const score = setScore(exercise, set)
      // Replaces the day's set, like the server does
      setSets(
        Array.from({ length: count }, (_, i) => ({
          setNumber: i + 1,
          weight: set.weight,
          reps: set.reps,
          volume: 0,
          bands: set.bands,
          equipment: set.equipment,
        }))
      )
      setEstimated1RM(score)
      setIsRepMaxPR(!best || score > setScore(exercise, best))
      setEditing(false)
      onSave({ set, count, sessionId, start })
      return
    }

    setLoading(true)
    try {
      let id = sessionId
      if (!id) {
        id = await startSession(start)
        setSessionId(id)
      }
      const res = await fetch(`/api/sessions/${id}/sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...set, count, replace: true }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'השמירה נכשלה, נסי שוב')
        return
      }

      setSets(
        (data.sets as SetData[]).map((s) => ({
          setNumber: s.setNumber,
          weight: s.weight,
          reps: s.reps,
          volume: s.volume,
          bands: s.bands,
          equipment: s.equipment,
        }))
      )
      setEditing(false)
      setEstimated1RM(data.session.estimated1RM)
      setIsRepMaxPR(data.session.isRepMaxPR)
      setToast(getSetEncouragement())
      setTimeout(() => setToast(null), 1800)
    } catch {
      setError('השמירה נכשלה, נסי שוב')
    } finally {
      setLoading(false)
    }
  }, [loading, entry, kind, equipment, finished, sessionId, start, onSave, exercise, history])


  if (finished) {
    return (
      <div className="w-full max-w-xl mx-auto px-5 pt-10 pb-6 space-y-5 text-center">
        <ConfettiCannon fire={isRepMaxPR} />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <Check size={26} strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">{exerciseName}</h1>
          <p className="text-muted-foreground mt-1">הסט נשמר</p>
        </div>

        {isRepMaxPR && (
          <div className="rounded-2xl border border-pr/40 bg-pr-soft p-5">
            <Trophy size={22} strokeWidth={1.75} className="mx-auto mb-2 text-pr" />
            <div className="font-semibold text-pr-foreground">שיא אישי חדש</div>
          </div>
        )}


        {level && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="text-xs text-muted-foreground mb-1.5">הרמה שלך בתרגיל הזה</div>
            <div className="text-xl font-semibold text-primary">{level.label}</div>
            <p className="text-sm text-muted-foreground mt-2">{getEncouragementMessage(level.label)}</p>
          </div>
        )}

        <Button
          size="lg"
          onClick={finish}
          className="w-full h-14 text-base shadow-[0_4px_0_0] shadow-primary/40 active:translate-y-[4px] active:shadow-none"
        >
          סיימתי
        </Button>
        <button
          type="button"
          onClick={() => {
            setEditing(true)
            setIsRepMaxPR(false)
          }}
          className={`${tapPill} mx-auto text-sm`}
        >
          <Pencil size={15} />
          עריכת הסט
        </button>
        {autoReturnSeconds ? (
          <p className="text-sm text-muted-foreground">חוזרים למסך הראשי…</p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="w-full max-w-xl mx-auto px-5 pt-8 pb-6 space-y-6">
      {onBack ? (
        <button type="button" onClick={onBack} className={`${tapPill} text-sm`}>
          <ChevronRight size={18} />
          חזרה
        </button>
      ) : backHref && (
        <Link href={backHref} className={`${tapPill} text-sm`}>
          <ChevronRight size={18} />
          חזרה
        </Link>
      )}

      <div className="text-center">
        <h1 className="text-2xl font-semibold">{exerciseName}</h1>
        {editing && saved ? (
          <div className="mt-3 rounded-2xl border border-border bg-card px-5 py-3">
            <div className="text-xs text-muted-foreground">הסט שלך היום</div>
            <div className="text-xl font-semibold tabular-nums">{formatPerformance(saved)}</div>
            {formatTotal(saved) && (
              <div className="text-sm text-muted-foreground tabular-nums">{formatTotal(saved)}</div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-muted-foreground">הזיני את הסט הכי חזק שלך היום</p>
        )}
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
          {formatTotal(personalBest) && (
            <div className="text-sm text-pr-foreground/80 tabular-nums">{formatTotal(personalBest)}</div>
          )}
          {/* Comparing by total load, the record may be from other equipment */}
          {personalBest.equipment && personalBest.equipment !== equipment && (
            <div className="text-sm text-pr-foreground mt-0.5">
              עם {equipmentShortLabel(personalBest.equipment)}
            </div>
          )}
          <div className="text-xs text-muted-foreground mt-1">{personalBest.date}</div>
          {levels && (
            <div className="mt-3 space-y-0.5 border-t border-pr/30 pt-3 text-sm">
              <div>
                {levels.current ? (
                  <>
                    הרמה שלך: <span className="font-semibold text-primary">{levels.current}</span>
                  </>
                ) : (
                  'עוד לא ברמה הראשונה'
                )}
              </div>
              {levels.next ? (
                <div className="text-muted-foreground">
                  לרמת {levels.next.label}:{' '}
                  <span className="font-medium text-foreground tabular-nums">
                    {formatPerformance(levels.next.target)}
                  </span>
                </div>
              ) : (
                <div className="text-muted-foreground">הגעת לרמה הגבוהה ביותר</div>
              )}
            </div>
          )}
        </div>
      ) : null}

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
          className="w-full h-16 text-lg shadow-[0_4px_0_0] shadow-primary/40 active:translate-y-[4px] active:shadow-none"
        >
          {loading
            ? 'שומרת...'
            : editing
              ? 'עדכני סט'
              : remaining > 1
                ? `שמרי ${remaining} סטים`
                : 'שמרי סט'}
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
