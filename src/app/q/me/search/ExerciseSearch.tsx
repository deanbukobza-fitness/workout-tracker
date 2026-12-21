'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { tapCard } from '@/components/kiosk/tap-styles'

export default function ExerciseSearch({ exercises }: { exercises: { id: string; name: string }[] }) {
  const [query, setQuery] = useState('')
  const q = query.trim()
  const shown = q ? exercises.filter((e) => e.name.includes(q)) : exercises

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
        {shown.map((e) => (
          <Link key={e.id} href={`/q/me/${e.id}`} className={`${tapCard} flex items-center gap-3 px-5 py-4`}>
            <span className="flex-1 text-lg font-medium">{e.name}</span>
            <ChevronLeft size={20} className="text-primary" />
          </Link>
        ))}
        {shown.length === 0 && <p className="py-8 text-center text-muted-foreground">לא נמצאו תרגילים</p>}
      </div>
    </div>
  )
}
