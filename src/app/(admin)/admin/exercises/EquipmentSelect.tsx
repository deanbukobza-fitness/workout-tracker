'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EQUIPMENT_OPTIONS, kindOf, type Equipment } from '@/lib/equipment'

interface Settings {
  equipment: Equipment[]
  bandAssists: boolean
  compareByTotal: boolean
}

interface Props extends Settings {
  exerciseId: string
}

// Picks what an exercise can be performed with (one or more), saving as soon
// as anything changes - so a whole catalog can be set up straight from the
// list. The first option picked is the default an athlete starts on.
export default function EquipmentSelect({ exerciseId, ...initial }: Props) {
  const router = useRouter()
  const [settings, setSettings] = useState<Settings>(initial)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  async function save(next: Settings) {
    const previous = settings
    setSettings(next)
    setSaving(true)
    setFailed(false)
    try {
      const res = await fetch(`/api/exercises/${exerciseId}/equipment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setSettings(previous)
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  function toggle(option: Equipment) {
    const equipment = settings.equipment.includes(option)
      ? settings.equipment.filter((e) => e !== option)
      : [...settings.equipment, option]
    save({ ...settings, equipment })
  }

  const weightedCount = settings.equipment.filter((e) => kindOf(e) === 'WEIGHT').length
  const unassigned = settings.equipment.length === 0

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`text-xs me-1 ${unassigned ? 'text-warning font-medium' : 'text-muted-foreground'}`}>
          {unassigned ? 'ציוד: לא שויך' : 'ציוד:'}
        </span>
        {EQUIPMENT_OPTIONS.map((o) => {
          const index = settings.equipment.indexOf(o.value)
          const selected = index >= 0
          return (
            <button
              key={o.value}
              type="button"
              disabled={saving}
              aria-pressed={selected}
              onClick={() => toggle(o.value)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {o.short}
              {selected && settings.equipment.length > 1 && index === 0 && ' · ברירת מחדל'}
            </button>
          )
        })}
      </div>

      {(weightedCount > 1 || settings.equipment.includes('BAND')) && (
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
          {weightedCount > 1 && (
            <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={settings.compareByTotal}
                disabled={saving}
                onChange={(e) => save({ ...settings, compareByTotal: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              שיא לפי משקל כולל (שתי משקולות יד = מוט)
            </label>
          )}
          {settings.equipment.includes('BAND') && (
            <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={settings.bandAssists}
                disabled={saving}
                onChange={(e) => save({ ...settings, bandAssists: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              גומיית עזר (בלי גומייה = הרמה הכי גבוהה)
            </label>
          )}
        </div>
      )}

      {failed && <span className="text-xs text-destructive">השמירה נכשלה</span>}
    </div>
  )
}
