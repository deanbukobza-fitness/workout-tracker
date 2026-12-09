'use client'

import { useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import ConfettiCannon from '@/components/shared/ConfettiCannon'
import YouTubeEmbed from '@/components/shared/YouTubeEmbed'
import { ChevronDown, ChevronUp, Flame, Plus, CheckCircle, Trophy } from 'lucide-react'
import SetInput, { initialEntry } from '@/components/logging/SetInput'
import { startSession, type StartSession } from '@/components/logging/start-session'
import type { ExerciseHistory } from '@/lib/personal-best'
import {
  formatPerformanceWithTotal,
  kindOf,
  primaryKind,
  snapWeight,
  volumeUnit,
  type Equipment,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

interface SetData {
  setNumber: number
  weight: number
  reps: number
  volume: number
  bands: string[]
  equipment: Equipment | null
}

interface SessionState {
  totalVolume: number
  estimated1RM: number
  isVolumePR: boolean
}

interface Props {
  // Created on the first save, so opening this screen and leaving doesn't
  // leave an empty workout behind
  start: StartSession
  exerciseName: string
  exercise: ExerciseEquipment
  history: ExerciseHistory
  youtubeUrl?: string | null
}

export default function SetLogger({ start, exerciseName, exercise, history, youtubeUrl }: Props) {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const router = useRouter()
  const [sets, setSets] = useState<SetData[]>([])
  const [entry, setEntry] = useState<SetPerformance>(() => initialEntry(exercise, history))
  const { equipment } = entry
  const kind = kindOf(equipment)
  const weighted = primaryKind(exercise) === 'WEIGHT'
  const unit = volumeUnit(exercise)
  const [error, setError] = useState<string | null>(null)
  const [sessionState, setSessionState] = useState<SessionState | null>(null)
  const [firePR, setFirePR] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const prTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const addSet = useCallback(async () => {
    if (loading) return
    const set = { ...entry, weight: kind === 'WEIGHT' ? snapWeight(equipment, entry.weight) : 0 }
    if (set.reps <= 0 || (kind === 'WEIGHT' && set.weight <= 0)) return
    if (kind === 'BAND' && set.bands.length === 0) {
      setError('בחרי גומייה')
      return
    }
    setError(null)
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
        body: JSON.stringify(set),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'השמירה נכשלה, נסי שוב')
        return
      }

      setSets((prev) => [...prev, {
        setNumber: data.set.setNumber,
        weight: data.set.weight,
        reps: data.set.reps,
        volume: data.set.volume,
        bands: data.set.bands,
        equipment: data.set.equipment,
      }])
      setSessionState(data.session)
    } catch {
      setError('השמירה נכשלה, נסי שוב')
    } finally {
      setLoading(false)
    }
  }, [loading, entry, kind, equipment, sessionId, start])

  const finishWorkout = useCallback(() => {
    if (sets.length === 0) return

    if (sessionState?.isVolumePR) {
      setFirePR(true)
      if (prTimeoutRef.current) clearTimeout(prTimeoutRef.current)
      prTimeoutRef.current = setTimeout(() => {
        router.push('/dashboard')
      }, 4000)
    } else {
      router.push('/dashboard')
    }
  }, [sets.length, sessionState, router])

  const totalVolume = sets.reduce((s, set) => s + set.volume, 0)

  return (
    <div className="flex flex-col min-h-[calc(100vh-8rem)] pb-36">
      <ConfettiCannon fire={firePR} />

      <div className="p-4 space-y-4">
        <h1 className="text-2xl font-semibold">{exerciseName}</h1>

        {/* PR Banner — shown after finishing */}
        {firePR && (
          <div className="rounded-2xl border border-pr/40 bg-pr-soft p-5 text-center">
            <Trophy size={22} strokeWidth={1.75} className="mx-auto mb-2 text-pr" />
            <div className="font-semibold text-pr-foreground">שיא אישי חדש</div>
            <div className="text-sm text-muted-foreground mt-1">נפח אימון: {totalVolume.toFixed(0)} {unit}</div>
          </div>
        )}

        {/* YouTube toggle */}
        {youtubeUrl && (
          <div>
            <button
              className="flex items-center gap-2 text-sm text-primary font-medium"
              onClick={() => setShowVideo((v) => !v)}
            >
              {showVideo ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {showVideo ? 'הסתר סרטון' : 'הצג סרטון הדגמה'}
            </button>
            {showVideo && <YouTubeEmbed url={youtubeUrl} className="mt-2" />}
          </div>
        )}

        {/* Sets table */}
        {sets.length > 0 && (
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-2 text-center font-medium">סט</th>
                  <th className="p-2 text-center font-medium">ביצוע</th>
                  {weighted && <th className="p-2 text-center font-medium">נפח</th>}
                </tr>
              </thead>
              <tbody>
                {sets.map((s) => (
                  <tr key={s.setNumber} className="border-t border-border">
                    <td className="p-2 text-center">{s.setNumber}</td>
                    <td className="p-2 text-center font-medium">{formatPerformanceWithTotal(s)}</td>
                    {weighted && (
                      <td className="p-2 text-center text-muted-foreground">{s.volume}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Running volume */}
        {sets.length > 0 && (
          <div className="flex items-center justify-between rounded-lg p-3 transition-colors bg-muted">
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <Flame size={14} />
              {weighted ? 'נפח כולל' : 'סך הכל'}
            </span>
            <span className="font-bold text-lg">
              {totalVolume.toFixed(0)} {unit}
            </span>
          </div>
        )}

        {sessionState && weighted && (
          <div className="text-xs text-muted-foreground text-center">
            1RM משוערת: {sessionState.estimated1RM.toFixed(1)} ק״ג
          </div>
        )}
      </div>

      {/* Fixed input panel */}
      <div className="fixed bottom-16 right-0 left-0 bg-card border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SetInput
          exercise={exercise}
          history={history}
          value={entry}
          onChange={(next) => {
            setEntry(next)
            setError(null)
          }}
          size="md"
        />
        {error && <p className="mt-2 text-center text-sm text-destructive">{error}</p>}

        <div className="flex gap-2 mt-3">
          <Button
            onClick={addSet}
            disabled={loading}
            className="flex-1 h-12 text-base"
          >
            {loading ? 'שומרת...' : <><Plus size={18} className="ms-1" />סט {sets.length + 1}</>}
          </Button>
          {sets.length > 0 && (
            <Button
              onClick={finishWorkout}
              disabled={loading}
              variant="outline"
              className="flex-1 h-12 text-base"
            >
              <CheckCircle size={18} className="ms-1" />
              סיום אימון
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
