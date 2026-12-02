'use client'

import { useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import ConfettiCannon from '@/components/shared/ConfettiCannon'
import YouTubeEmbed from '@/components/shared/YouTubeEmbed'
import type { PersonalBest } from '@/lib/personal-best'
import { assignLevel, getEncouragementMessage, type BenchmarkData } from '@/lib/level-utils'
import { getSetEncouragement } from '@/lib/encouragement'
import { ChevronDown, ChevronUp, ChevronRight, Plus, Minus, Trophy, Check } from 'lucide-react'

const TOTAL_SETS = 3

interface SetData {
  setNumber: number
  weight: number
  reps: number
  volume: number
}

interface Props {
  sessionId: string
  exerciseName: string
  youtubeUrl?: string | null
  benchmarks: BenchmarkData[]
  bodyweightKg: number | null
  ageYears: number | null
  initialSets: SetData[]
  initialEstimated1RM: number
  finishHref?: string
  personalBest?: PersonalBest | null
  backHref?: string
}

export default function KeyExerciseLogger({
  sessionId,
  exerciseName,
  youtubeUrl,
  benchmarks,
  bodyweightKg,
  ageYears,
  initialSets,
  initialEstimated1RM,
  finishHref = '/dashboard',
  personalBest = null,
  backHref,
}: Props) {
  const router = useRouter()
  const [sets, setSets] = useState<SetData[]>(initialSets)
  const [weight, setWeight] = useState(personalBest?.weight ?? 20)
  const [reps, setReps] = useState(personalBest?.reps ?? 10)
  const [loading, setLoading] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [estimated1RM, setEstimated1RM] = useState(initialEstimated1RM)
  const [isRepMaxPR, setIsRepMaxPR] = useState(false)
  const [isVolumePR, setIsVolumePR] = useState(false)

  const finished = sets.length >= TOTAL_SETS

  const level = useMemo(
    () => (finished ? assignLevel(estimated1RM, benchmarks, bodyweightKg, ageYears) : null),
    [finished, estimated1RM, benchmarks, bodyweightKg, ageYears]
  )

  const saveSet = useCallback(async () => {
    if (loading || weight <= 0 || reps <= 0 || finished) return
    setLoading(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}/sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weight, reps }),
      })
      const data = await res.json()

      setSets((prev) => [
        ...prev,
        {
          setNumber: data.set.setNumber,
          weight: data.set.weight,
          reps: data.set.reps,
          volume: data.set.volume,
        },
      ])
      setEstimated1RM(data.session.estimated1RM)
      setIsRepMaxPR(data.session.isRepMaxPR)
      setIsVolumePR(data.session.isVolumePR)
      setToast(getSetEncouragement())
      setTimeout(() => setToast(null), 1800)
    } finally {
      setLoading(false)
    }
  }, [loading, weight, reps, finished, sessionId])

  if (finished) {
    return (
      <div className="max-w-xl mx-auto px-5 pt-10 pb-6 space-y-5 text-center">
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
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto px-5 pt-8 pb-6 space-y-6">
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
            השיא שלך בתרגיל הזה
          </div>
          <div className="text-2xl font-semibold text-pr-foreground tabular-nums">
            {personalBest.weight} ק״ג × {personalBest.reps} חזרות
          </div>
          <div className="text-xs text-muted-foreground mt-1">{personalBest.date}</div>
        </div>
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          פעם ראשונה בתרגיל הזה — בהצלחה!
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

      <div className="flex gap-4 items-end">
        <div className="flex-1">
          <label className="text-sm text-muted-foreground mb-1 block text-center">משקל (ק״ג)</label>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 shrink-0 rounded-xl"
              onClick={() => setWeight((w) => Math.max(0, Math.round((w - 2.5) * 10) / 10))}
            >
              <Minus size={16} />
            </Button>
            <Input
              type="number"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="text-center text-xl font-semibold tabular-nums h-12 rounded-xl"
              min={0}
              step={2.5}
            />
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 shrink-0 rounded-xl"
              onClick={() => setWeight((w) => Math.round((w + 2.5) * 10) / 10)}
            >
              <Plus size={16} />
            </Button>
          </div>
        </div>

        <div className="flex-1">
          <label className="text-sm text-muted-foreground mb-1 block text-center">חזרות</label>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 shrink-0 rounded-xl"
              onClick={() => setReps((r) => Math.max(1, r - 1))}
            >
              <Minus size={16} />
            </Button>
            <Input
              type="number"
              value={reps}
              onChange={(e) => setReps(Number(e.target.value))}
              className="text-center text-xl font-semibold tabular-nums h-12 rounded-xl"
              min={1}
            />
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 shrink-0 rounded-xl"
              onClick={() => setReps((r) => r + 1)}
            >
              <Plus size={16} />
            </Button>
          </div>
        </div>
      </div>

      <Button size="lg" onClick={saveSet} disabled={loading} className="w-full h-14 text-base">
        {loading ? 'שומרת...' : 'שמרי סט'}
      </Button>
    </div>
  )
}
