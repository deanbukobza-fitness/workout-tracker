'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EQUIPMENT_OPTIONS, isEquipment, type Equipment } from '@/lib/equipment'

interface Props {
  exerciseId: string
  equipment: Equipment | null
  bandAssists: boolean
}

// Picks what an exercise is performed with, saving as soon as it changes -
// so a whole catalog can be assigned straight from the list
export default function EquipmentSelect({ exerciseId, equipment, bandAssists }: Props) {
  const router = useRouter()
  const [value, setValue] = useState<Equipment | null>(equipment)
  const [assists, setAssists] = useState(bandAssists)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  async function save(nextEquipment: Equipment | null, nextAssists: boolean) {
    const previous = { value, assists }
    setValue(nextEquipment)
    setAssists(nextAssists)
    setSaving(true)
    setFailed(false)
    try {
      const res = await fetch(`/api/exercises/${exerciseId}/equipment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ equipment: nextEquipment, bandAssists: nextAssists }),
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setValue(previous.value)
      setAssists(previous.assists)
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <select
        aria-label="סוג ציוד"
        value={value ?? ''}
        disabled={saving}
        onChange={(e) => save(isEquipment(e.target.value) ? e.target.value : null, false)}
        className={`h-9 rounded-lg border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/30 ${
          value ? 'border-input' : 'border-warning text-warning'
        }`}
      >
        <option value="">ציוד: לא שויך</option>
        {EQUIPMENT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {value === 'BAND' && (
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={assists}
            disabled={saving}
            onChange={(e) => save('BAND', e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          גומיית עזר (גומייה חזקה יותר מקלה)
        </label>
      )}

      {failed && <span className="text-xs text-destructive">השמירה נכשלה</span>}
    </div>
  )
}
