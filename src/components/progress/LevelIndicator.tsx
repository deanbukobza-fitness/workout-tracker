'use client'

import type { BenchmarkData, LevelDistributionEntry } from '@/lib/level-utils'
import { getEncouragementMessage } from '@/lib/level-utils'
import { useMemo } from 'react'

// One brand hue, light to dark, so the scale reads as progression rather
// than five unrelated colours
const levelColors: Record<number, string> = {
  1: 'bg-level-1',
  2: 'bg-level-2',
  3: 'bg-level-3',
  4: 'bg-level-4',
  5: 'bg-level-5',
}

interface Props {
  myLevel: BenchmarkData | null
  myBest1RM: number
  distribution: LevelDistributionEntry[]
  totalStudioAthletes: number
}

export default function LevelIndicator({
  myLevel,
  myBest1RM,
  distribution,
  totalStudioAthletes,
}: Props) {
  const encouragement = useMemo(
    () => (myLevel ? getEncouragementMessage(myLevel.label) : 'המשיכי להתאמן!'),
    [myLevel]
  )

  const myDistEntry = distribution.find((d) => d.label === myLevel?.label)
  const myPercentage = myDistEntry?.percentage ?? 0

  return (
    <div className="rounded-2xl border border-border p-5 space-y-5 bg-card">
      <h3 className="font-semibold">הרמה שלך</h3>

      {myBest1RM === 0 ? (
        <p className="text-muted-foreground text-sm">
          בצעי את הסט הראשון כדי לראות את הרמה שלך
        </p>
      ) : (
        <>
          {/* Level badge */}
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-primary px-4 py-1.5 font-medium text-primary-foreground text-sm">
              {myLevel?.label ?? 'טרם הוקצתה'}
            </div>
            <div className="text-sm text-muted-foreground">
              1RM משוערת:{' '}
              <span className="font-semibold text-foreground tabular-nums">{myBest1RM.toFixed(1)} ק״ג</span>
            </div>
          </div>

          {/* Studio distribution bar */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">
              התפלגות רמות בסטודיו ({totalStudioAthletes} מתאמנות)
            </p>
            <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5">
              {distribution.map((d) => (
                <div
                  key={d.label}
                  className={`${levelColors[d.levelOrder]} transition-all ${
                    d.label === myLevel?.label ? '' : 'opacity-50'
                  }`}
                  style={{ width: `${Math.max(d.percentage, d.count > 0 ? 5 : 0)}%` }}
                  title={`${d.label}: ${d.percentage}%`}
                />
              ))}
            </div>
            <div className="flex justify-between mt-2">
              {distribution.map((d) => (
                <div key={d.label} className="text-center" style={{ flex: 1 }}>
                  <div
                    className={`text-xs ${
                      d.label === myLevel?.label ? 'font-semibold text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {d.label}
                  </div>
                  <div className="text-xs text-muted-foreground">{d.percentage}%</div>
                </div>
              ))}
            </div>
          </div>

          {/* Peer comparison */}
          {myLevel && (
            <div className="rounded-xl bg-secondary p-4 text-center">
              <p className="text-sm font-medium text-secondary-foreground">
                את בין {myPercentage}% מחברות הסטודיו ברמה זו
              </p>
              <p className="text-sm mt-1 text-muted-foreground">{encouragement}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
