'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { tapCard } from '@/components/kiosk/tap-styles'

interface Props {
  exercises: { id: string; name: string }[]
  // Links to `${basePath}/${exerciseId}` (phone pages) or a callback (the
  // kiosk's single screen)
  basePath?: string
  onPick?: (exerciseId: string) => void
}

// Any exercise she can progress in, searched by name - the "תרגיל אחר" list
// on the phone and the kiosk
export default function ExerciseSearch({ exercises, basePath, onPick }: Props) {
  const [query, setQuery] = useState('')
  const q = query.trim()
  const shown = q ? exercises.filter((e) => e.name.includes(q)) : exercises
  const row = `${tapCard} flex w-full items-center gap-3 px-5 py-4 text-start`

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="חיפוש לפי שם התרגיל..."
          className="h-14 rounded-xl pr-10 text-lg"
          autoFocus
        />
      </div>
      <div className="flex flex-col gap-3">
        {shown.map((e) => {
          const body = (
            <>
              <span className="flex-1 text-lg font-medium">{e.name}</span>
              <ChevronLeft size={20} className="text-primary" />
            </>
          )
          return onPick ? (
            <button key={e.id} type="button" onClick={() => onPick(e.id)} className={row}>
              {body}
            </button>
          ) : (
            <Link key={e.id} href={`${basePath}/${e.id}`} className={row}>
              {body}
            </Link>
          )
        })}
        {shown.length === 0 && <p className="py-8 text-center text-muted-foreground">לא נמצאו תרגילים</p>}
      </div>
    </div>
  )
}
