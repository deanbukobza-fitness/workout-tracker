'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Search, Users } from 'lucide-react'
import { tapCard, tapPill } from '@/components/kiosk/tap-styles'
import { compareAthleteNames } from '@/lib/name-order'

export interface Athlete {
  id: string
  name: string
}

interface Props {
  liveClassId: number | null
  // Where tapping a name goes: `${basePath}/${athleteId}` - the kiosk's own
  // pages, or the phone flow's "this is me" step
  basePath?: string
  // In-app use: called with the athlete instead of navigating
  onPick?: (athlete: Athlete) => void
  // Changing it clears the search and "show all", for the next athlete
  resetSignal?: number
}

export default function AthletePicker({ liveClassId, basePath = '/kiosk', onPick, resetSignal }: Props) {
  const router = useRouter()
  const [athletes, setAthletes] = useState<Athlete[]>([])
  const [rosterIds, setRosterIds] = useState<Set<string> | null>(null)
  const [rosterAthletes, setRosterAthletes] = useState<Athlete[]>([])
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setQuery('')
    setShowAll(false)
  }, [resetSignal])

  useEffect(() => {
    fetch('/api/kiosk/athletes')
      .then((res) => res.json())
      .then((data) => setAthletes(data))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!liveClassId) return
    fetch(`/api/kiosk/roster?classId=${liveClassId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!Array.isArray(data.athleteIds)) return
        setRosterIds(new Set<string>(data.athleteIds))
        // Add anyone booked who isn't in the general list (just added)
        if (Array.isArray(data.athletes)) setRosterAthletes(data.athletes)
      })
      .catch(() => {
        // roster lookup failing just means no filtering - the full list
        // (already loaded) stays usable
      })
  }, [liveClassId])

  const known = new Set(athletes.map((a) => a.id))
  const allAthletes = [...athletes, ...rosterAthletes.filter((a) => !known.has(a.id))].sort((a, b) =>
    compareAthleteNames(a.name, b.name)
  )
  const isFiltering = !!rosterIds && !showAll
  const base = isFiltering ? allAthletes.filter((a) => rosterIds!.has(a.id)) : allAthletes
  const filtered = base.filter((a) => a.name.includes(query.trim()))

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          size={18}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="חיפוש לפי שם..."
          className="h-14 text-lg pr-10 rounded-xl"
        />
      </div>

      {rosterIds && (
        <div className="flex justify-center">
          <button onClick={() => setShowAll((v) => !v)} className={`${tapPill} text-sm`}>
            <Users size={16} />
            {showAll ? 'הצג רק את מי שבשיעור' : 'לא רואה את השם שלך? הצג את כל המתאמנות'}
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-center text-muted-foreground py-8">טוענת...</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map((a) => (
            <button
              key={a.id}
              onClick={() => (onPick ? onPick(a) : router.push(`${basePath}/${a.id}`))}
              className={`${tapCard} py-6 px-4 text-lg font-semibold text-center`}
            >
              {a.name}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="col-span-full text-center text-muted-foreground py-8">
              לא נמצאו מתאמנות
            </p>
          )}
        </div>
      )}
    </div>
  )
}
