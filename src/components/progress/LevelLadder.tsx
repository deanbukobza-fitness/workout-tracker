import { Check } from 'lucide-react'
import { LEVEL_LABELS } from '@/lib/level-labels'

// Each level's own color: white, yellow, green, and the studio's brand
// color for the top one
const LEVEL_STYLES: Record<string, string> = {
  מתאמנת: 'border-border bg-white text-foreground',
  'מבינה עניין': 'border-amber-300 bg-amber-100 text-amber-900',
  מתקדמת: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  מקצוענית: 'border-primary bg-primary text-primary-foreground',
}

// "הרמה שלך:" and the 4 levels in a row, in order, each in its color -
// hers stands out (full color, a check), the others are faded. `current`
// null: still below the first level, none stands out.
export default function LevelLadder({ current, className = '' }: { current: string | null; className?: string }) {
  return (
    <div className={`space-y-1.5 text-center ${className}`}>
      <div className="text-sm text-muted-foreground">הרמה שלך:</div>
      <div className="flex flex-nowrap items-center justify-center gap-1 text-[11px] sm:gap-1.5 sm:text-sm">
        {LEVEL_LABELS.map((label) => {
          const mine = label === current
          return (
            <span
              key={label}
              className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 sm:gap-1 sm:px-2.5 ${
                LEVEL_STYLES[label]
              } ${mine ? 'font-semibold shadow-sm ring-1 ring-offset-1 ring-current/40' : 'opacity-35'}`}
            >
              {mine && <Check size={12} strokeWidth={3} />}
              {label}
            </span>
          )
        })}
      </div>
    </div>
  )
}

// The nearest set that takes her to the next level, or that she's at the
// top - under the ladder, on the exercise list and in the exercise
export function NextLevelLine({
  next,
  className = '',
}: {
  next: { label: string; target: string; alternative?: string | null } | null
  className?: string
}) {
  return (
    <div className={`text-center text-sm text-muted-foreground ${className}`}>
      {next ? (
        <>
          לרמת {next.label}:{' '}
          <span className="font-medium text-foreground tabular-nums">{next.target}</span>
          {next.alternative && (
            <div className="mt-0.5">
              או:{' '}
              <span className="font-medium text-foreground tabular-nums">{next.alternative}</span>
            </div>
          )}
        </>
      ) : (
        'הגעת לרמה הגבוהה ביותר'
      )}
    </div>
  )
}
