'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Search, Users } from 'lucide-react'

interface Athlete {
  id: string
  name: string
}

interface Props {
  liveClassId: number | null
  // Where tapping a name goes: `${basePath}/${athleteId}` - the kiosk's own
  // pages, or the phone flow's "this is me" step
  basePath?: string
}

export default function AthletePicker({ liveClassId, basePath = '/kiosk' }: Props) {
  const router = useRouter()
  const [athletes, setAthletes] = useState<Athlete[]>([])
  const [rosterIds, setRosterIds] = useState<Set<string> | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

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
        if (Array.isArray(data.athleteIds)) setRosterIds(new Set<string>(data.athleteIds))
      })
      .catch(() => {
        // roster lookup failing just means no filtering - the full list
        // (already loaded) stays usable
      })
  }, [liveClassId])

  const isFiltering = !!rosterIds && !showAll
  const base = isFiltering ? athletes.filter((a) => rosterIds!.has(a.id)) : athletes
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
          <button
            onClick={() => setShowAll((v) => !v)}
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            <Users size={14} />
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
              onClick={() => router.push(`${basePath}/${a.id}`)}
              className="rounded-2xl border border-border bg-card hover:bg-secondary active:bg-secondary transition-colors py-6 px-4 text-lg font-medium text-center"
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
