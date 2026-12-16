'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import type { ProgressPoint } from '@/lib/progress-summary'

const PRIMARY = '#835f53'
const GRID = '#e6dcd5'
const AXIS = { fontSize: 10, fill: '#7a6a63' }

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric' }).format(
    new Date(iso)
  )

// One exercise over time: her best set in each workout. The line follows the
// weight (or reps); the tooltip shows the set as she entered it.
export default function AthleteProgressChart({ points, unit }: { points: ProgressPoint[]; unit: string }) {
  const data = points.map((p) => ({ date: shortDate(p.date), value: p.value, label: p.label }))
  return (
    <ResponsiveContainer width="100%" height={160}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="date" tick={AXIS} axisLine={false} tickLine={false} reversed />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} orientation="right" allowDecimals={false} />
        <Tooltip
          formatter={(_v: unknown, _n: unknown, item: { payload?: { label?: string } }) =>
            [item.payload?.label ?? '', ''] as [string, string]
          }
          labelFormatter={(l) => String(l)}
          separator=""
        />
        <Line
          type="monotone"
          dataKey="value"
          name={unit}
          stroke={PRIMARY}
          strokeWidth={2}
          dot={{ r: 3, fill: PRIMARY }}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
