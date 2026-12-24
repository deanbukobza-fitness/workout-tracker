'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Item {
  externalId: number
  name: string
  status: 'new' | 'active' | 'hidden'
  localId: string | null
}

export default function AddFromBuilderList({ items }: { items: Item[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const shown = useMemo(() => {
    const q = query.trim()
    const filtered = q ? items.filter((i) => i.name.includes(q)) : items
    // Not-yet-added first
    const rank = { new: 0, hidden: 1, active: 2 }
    return [...filtered].sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name, 'he'))
  }, [items, query])

  async function add(externalId: number) {
    setBusy(externalId)
    setError(null)
    try {
      const res = await fetch('/api/admin/exercises/from-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ externalId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'ההוספה נכשלה')
      router.push(`/admin/exercises/${data.id}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(null)
    }
  }

  const newCount = items.filter((i) => i.status === 'new').length

  return (
    <div className="space-y-3">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="חיפוש תרגיל לפי שם"
        className="h-11"
      />
      <p className="text-xs text-muted-foreground">
        {items.length} תרגילים בתוכנת הבנייה · {newCount} עוד לא במעקב
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {shown.length === 0 && <div className="p-4 text-sm text-muted-foreground">לא נמצאו תרגילים</div>}
        {shown.map((item) => (
          <div key={item.externalId} className="flex items-center justify-between gap-3 p-3">
            <span className={item.status === 'active' ? 'text-muted-foreground' : 'font-medium'}>{item.name}</span>
            {item.status === 'active' ? (
              <Link
                href={`/admin/exercises/${item.localId}`}
                className="shrink-0 text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                כבר במעקב · עריכה
              </Link>
            ) : (
              <Button
                size="sm"
                variant={item.status === 'new' ? 'default' : 'outline'}
                disabled={busy !== null}
                onClick={() => add(item.externalId)}
                className="shrink-0"
              >
                {busy === item.externalId ? 'מוסיף…' : item.status === 'new' ? 'הוספה' : 'החזרה'}
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
