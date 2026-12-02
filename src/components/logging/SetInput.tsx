'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Check, Minus, Plus } from 'lucide-react'
import {
  BANDS,
  kindOf,
  nextWeight,
  normalizeBands,
  prevWeight,
  snapWeight,
  weightFieldLabel,
  type Equipment,
  type SetPerformance,
} from '@/lib/equipment'

interface Props {
  equipment: Equipment | null
  value: SetPerformance
  onChange: (value: SetPerformance) => void
  // 'lg' for the kiosk / key-exercise screens, 'md' for the compact free logger
  size?: 'lg' | 'md'
}

interface StepperProps {
  label: string
  value: number
  onMinus: () => void
  onPlus: () => void
  onType: (n: number) => void
  onBlur?: () => void
  size: 'lg' | 'md'
}

function Stepper({ label, value, onMinus, onPlus, onType, onBlur, size }: StepperProps) {
  const box = size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-10 w-10'
  const field = size === 'lg' ? 'h-12 rounded-xl text-xl font-semibold' : 'h-10 text-lg font-bold'
  const labelClass = size === 'lg' ? 'text-sm' : 'text-xs'
  return (
    <div className="flex-1 min-w-0">
      <label className={`${labelClass} text-muted-foreground mb-1 block text-center`}>{label}</label>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className={`${box} shrink-0`} onClick={onMinus}>
          <Minus size={size === 'lg' ? 16 : 14} />
        </Button>
        <Input
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => onType(Number(e.target.value))}
          onBlur={onBlur}
          className={`text-center tabular-nums ${field}`}
          min={0}
        />
        <Button variant="outline" size="icon" className={`${box} shrink-0`} onClick={onPlus}>
          <Plus size={size === 'lg' ? 16 : 14} />
        </Button>
      </div>
    </div>
  )
}

// The inputs for one set, shaped by the exercise's equipment: a weight that
// moves along the weights that exist for it, band colors, or reps alone.
export default function SetInput({ equipment, value, onChange, size = 'lg' }: Props) {
  const kind = kindOf(equipment)

  function toggleBand(key: string) {
    const bands = value.bands.includes(key)
      ? value.bands.filter((b) => b !== key)
      : [...value.bands, key]
    onChange({ ...value, bands: normalizeBands(bands) })
  }

  return (
    <div className="space-y-4">
      {kind === 'BAND' && (
        <div>
          <div
            className={`${size === 'lg' ? 'text-sm' : 'text-xs'} text-muted-foreground mb-2 text-center`}
          >
            גומייה (אפשר לבחור יותר מאחת)
          </div>
          <div className="grid grid-cols-4 gap-2">
            {BANDS.map((band) => {
              const selected = value.bands.includes(band.key)
              return (
                <button
                  key={band.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleBand(band.key)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border bg-card transition-colors ${
                    size === 'lg' ? 'py-3' : 'py-2'
                  } ${selected ? 'border-primary ring-2 ring-primary/30' : 'border-border'}`}
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: band.color }}
                  >
                    {selected && <Check size={15} strokeWidth={3} />}
                  </span>
                  <span className="text-sm font-medium">{band.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className={`flex gap-4 items-end ${kind === 'WEIGHT' ? '' : 'max-w-[15rem] mx-auto'}`}>
        {kind === 'WEIGHT' && (
          <Stepper
            label={weightFieldLabel(equipment)}
            value={value.weight}
            size={size}
            onMinus={() => onChange({ ...value, weight: prevWeight(equipment, value.weight) })}
            onPlus={() => onChange({ ...value, weight: nextWeight(equipment, value.weight) })}
            onType={(weight) => onChange({ ...value, weight })}
            onBlur={() => onChange({ ...value, weight: snapWeight(equipment, value.weight) })}
          />
        )}
        <Stepper
          label="חזרות"
          value={value.reps}
          size={size}
          onMinus={() => onChange({ ...value, reps: Math.max(1, value.reps - 1) })}
          onPlus={() => onChange({ ...value, reps: value.reps + 1 })}
          onType={(reps) => onChange({ ...value, reps: Math.max(0, Math.round(reps)) })}
        />
      </div>
    </div>
  )
}
