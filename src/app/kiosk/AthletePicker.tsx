'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

interface Athlete {
  id: string
  name: string
}

export default function AthletePicker() {
  const router = useRouter()
  const [athletes, setAthletes] = useState<Athlete[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/kiosk/athletes')
      .then((res) => res.json())
      .then((data) => setAthletes(data))
      .finally(() => setLoading(false))
  }, [])

  const filtered = athletes.filter((a) => a.name.includes(query.trim()))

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
          className="h-14 text-lg pr-10"
        />
      </div>

      {loading ? (
        <p className="text-center text-muted-foreground py-8">טוענת...</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map((a) => (
            <button
              key={a.id}
              onClick={() => router.push(`/kiosk/${a.id}`)}
              className="rounded-2xl border-2 border-pink-200 bg-pink-50 hover:bg-pink-100 active:bg-pink-200 transition-colors py-6 px-4 text-lg font-bold text-center shadow-sm"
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
