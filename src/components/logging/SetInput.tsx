'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Check, Minus, Plus } from 'lucide-react'
import type { ExerciseHistory, PersonalBest } from '@/lib/personal-best'
import { tapControl, tapSelected } from '@/components/kiosk/tap-styles'
import {
  BANDS,
  defaultWeight,
  equipmentKey,
  isTwoSidedBar,
  platesPerSide,
  totalFromPerSide,
  equipmentShortLabel,
  kindOf,
  nextWeight,
  NO_BAND,
  normalizeBands,
  prevWeight,
  recordGroup,
  snapWeight,
  weightFieldLabel,
  type Equipment,
  type ExerciseEquipment,
  type SetPerformance,
} from '@/lib/equipment'

// Where a set starts when she picks an equipment: her best set with it, so
// most days she only confirms or nudges it
export function entryFor(
  exercise: ExerciseEquipment,
  history: ExerciseHistory,
  equipment: Equipment | null
): SetPerformance {
  const kind = kindOf(equipment)
  const best = history.byEquipment[equipmentKey(exercise, { weight: 1, reps: 1, bands: [], equipment })]
  return {
    equipment,
    weight: kind === 'WEIGHT' ? snapWeight(equipment, best?.weight ?? defaultWeight(equipment)) : 0,
    reps: best?.reps ?? 10,
    bands: kind === 'BAND' ? (best?.bands ?? []) : [],
  }
}

// The opening entry: the equipment she used last time (or the exercise's
// first option), at her best with it
export function initialEntry(exercise: ExerciseEquipment, history: ExerciseHistory): SetPerformance {
  return entryFor(exercise, history, history.lastEquipment ?? exercise.equipment[0] ?? null)
}

// Her record to beat for what's currently selected
export function bestFor(
  exercise: ExerciseEquipment,
  history: ExerciseHistory,
  entry: SetPerformance
): PersonalBest | null {
  return history.bests[recordGroup(exercise, entry)] ?? null
}

interface Props {
  exercise: ExerciseEquipment
  history: ExerciseHistory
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
  // A small line under the field (e.g. the total on the bar)
  hint?: string
  size: 'lg' | 'md'
}

function Stepper({ label, value, onMinus, onPlus, onType, onBlur, hint, size }: StepperProps) {
  const box = size === 'lg' ? 'h-14 w-14 rounded-xl' : 'h-11 w-11 rounded-lg'
  const field = size === 'lg' ? 'h-14 rounded-xl text-2xl font-semibold' : 'h-11 text-lg font-bold'
  const labelClass = size === 'lg' ? 'text-sm' : 'text-xs'
  return (
    <div className="flex-1 min-w-0">
      <label className={`${labelClass} text-muted-foreground mb-1 block text-center`}>{label}</label>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className={`${box} ${tapControl} shrink-0`} onClick={onMinus} aria-label="הפחתה">
          <Minus size={size === 'lg' ? 22 : 18} strokeWidth={2.5} />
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
        <Button variant="ghost" size="icon" className={`${box} ${tapControl} shrink-0`} onClick={onPlus} aria-label="הוספה">
          <Plus size={size === 'lg' ? 22 : 18} strokeWidth={2.5} />
        </Button>
      </div>
      {hint && <div className={`${labelClass} mt-1 text-center text-muted-foreground tabular-nums`}>{hint}</div>}
    </div>
  )
}

function Chip({
  selected,
  onClick,
  children,
  size,
}: {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
  size: 'lg' | 'md'
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-xl font-semibold ${
        size === 'lg' ? 'px-5 py-3 text-base' : 'px-3 py-2 text-sm'
      } ${selected ? tapSelected : tapControl}`}
    >
      {children}
    </button>
  )
}

// The inputs for one set, shaped by the selected equipment: a weight that
// moves along the weights that exist for it, band colors, or reps alone.
// When the exercise allows more than one equipment, a row of chips picks it.
export default function SetInput({ exercise, history, value, onChange, size = 'lg' }: Props) {
  const { equipment } = value
  const kind = kindOf(equipment)
  const caption = `${size === 'lg' ? 'text-sm' : 'text-xs'} text-muted-foreground mb-2 text-center`

  function toggleBand(key: string) {
    if (key === NO_BAND) {
      onChange({ ...value, bands: value.bands.includes(NO_BAND) ? [] : [NO_BAND] })
      return
    }
    const colors = value.bands.filter((b) => b !== NO_BAND)
    const next = colors.includes(key) ? colors.filter((b) => b !== key) : [...colors, key]
    onChange({ ...value, bands: normalizeBands(next) })
  }

  return (
    <div className="space-y-4">
      {exercise.equipment.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {exercise.equipment.map((option) => (
            <Chip
              key={option}
              size={size}
              selected={option === equipment}
              onClick={() => option !== equipment && onChange(entryFor(exercise, history, option))}
            >
              {equipmentShortLabel(option)}
            </Chip>
          ))}
        </div>
      )}

      {kind === 'BAND' && (
        <div>
          <div className={caption}>
            {exercise.bandAssists ? 'גומיית עזר (אפשר לשלב)' : 'גומייה (אפשר לשלב)'}
          </div>
          <div className={`grid gap-2 ${exercise.bandAssists ? 'grid-cols-5' : 'grid-cols-4'}`}>
            {BANDS.map((band) => {
              const selected = value.bands.includes(band.key)
              return (
                <button
                  key={band.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleBand(band.key)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl ${
                    size === 'lg' ? 'py-3' : 'py-2'
                  } ${selected ? `border-2 border-primary bg-card ring-2 ring-primary/30 shadow-[0_2px_0_0] shadow-primary/40` : 'border-2 border-primary/25 bg-card shadow-[0_2px_0_0] shadow-primary/20 transition-all hover:border-primary/50 active:translate-y-[2px] active:shadow-none'}`}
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
            {/* With assist bands, no band at all is the hardest level */}
            {exercise.bandAssists && (
              <button
                type="button"
                aria-pressed={value.bands.includes(NO_BAND)}
                onClick={() => toggleBand(NO_BAND)}
                className={`flex flex-col items-center gap-1.5 rounded-xl ${
                  size === 'lg' ? 'py-3' : 'py-2'
                } ${value.bands.includes(NO_BAND) ? `border-2 border-primary bg-card ring-2 ring-primary/30 shadow-[0_2px_0_0] shadow-primary/40` : 'border-2 border-primary/25 bg-card shadow-[0_2px_0_0] shadow-primary/20 transition-all hover:border-primary/50 active:translate-y-[2px] active:shadow-none'}`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground text-primary">
                  {value.bands.includes(NO_BAND) && <Check size={15} strokeWidth={3} />}
                </span>
                <span className="text-sm font-medium">בלי גומייה</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Weight and reps side by side, or stacked on a narrow phone so the
          weight (e.g. 12.5) fits its field */}
      <div
        className={`flex gap-4 ${
          kind === 'WEIGHT' ? 'flex-col sm:flex-row sm:items-start' : 'items-start max-w-[15rem] mx-auto'
        }`}
      >
        {kind === 'WEIGHT' && (
          <Stepper
            label={weightFieldLabel(equipment)}
            // On a two-sided bar she enters the plates on one side; the set
            // keeps the total (bar + both sides), so steps and snapping work
            // on the total as before - each step is one 1.25kg plate a side.
            // The total itself shows with her record, above.
            value={isTwoSidedBar(equipment) ? platesPerSide(equipment, value.weight) : value.weight}
            size={size}
            onMinus={() => onChange({ ...value, weight: prevWeight(equipment, value.weight) })}
            onPlus={() => onChange({ ...value, weight: nextWeight(equipment, value.weight) })}
            onType={(n) =>
              onChange({ ...value, weight: isTwoSidedBar(equipment) ? totalFromPerSide(equipment, n) : n })
            }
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
