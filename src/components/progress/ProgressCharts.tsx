'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { formatDate } from '@/lib/date-utils'
import { BarChart2 } from 'lucide-react'

const PRIMARY = '#835f53'
const SECONDARY = '#95786e'
const PR_COLOR = '#b08d57'
const GRID = '#e6dcd5'
const AXIS = { fontSize: 10, fill: '#7a6a63' }

interface Session {
  id: string
  loggedAt: string
  totalVolume: number
  estimated1RM: number
  isVolumePR: boolean
}

interface Props {
  sessions: Session[]
  // 'reps' for bodyweight work: the same two charts, counted in reps
  mode?: 'weight' | 'reps'
}

export default function ProgressCharts({ sessions, mode = 'weight' }: Props) {
  const unit = mode === 'weight' ? 'ק״ג' : 'חזרות'
  const volumeTitle = mode === 'weight' ? 'נפח אימון (ק״ג)' : 'סך החזרות באימון'
  const volumeName = mode === 'weight' ? 'נפח' : 'סך הכל'
  const bestTitle = mode === 'weight' ? '1RM משוערת (ק״ג)' : 'הכי הרבה חזרות בסט'
  const bestName = mode === 'weight' ? '1RM משוערת' : 'שיא בסט'
  const data = sessions.map((s) => ({
    date: formatDate(s.loggedAt),
    volume: Math.round(s.totalVolume),
    oneRM: Math.round(s.estimated1RM * 10) / 10,
    pr: s.isVolumePR,
  }))

  if (data.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-12">
        <BarChart2 size={28} strokeWidth={1.5} className="mx-auto mb-3" />
        <p className="text-sm">עוד אין נתונים. בצעי אימון ראשון כדי לראות את הגרף</p>
      </div>
    )
  }

  const CustomDot = (props: { cx?: number; cy?: number; payload?: { pr: boolean } }) => {
    const { cx, cy, payload } = props
    if (!payload?.pr) return null
    return (
      <g>
        <circle cx={cx} cy={cy} r={5} fill={PR_COLOR} stroke="#fffdfb" strokeWidth={2} />
      </g>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-xs text-muted-foreground">{volumeTitle}</h3>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v: unknown) => [`${v} ${unit}`, volumeName] as [string, string]}
              labelFormatter={(l) => `תאריך: ${l}`}
            />
            <Line
              type="monotone"
              dataKey="volume"
              stroke={PRIMARY}
              strokeWidth={2}
              dot={<CustomDot />}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div>
        <h3 className="mb-3 text-xs text-muted-foreground">{bestTitle}</h3>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v: unknown) => [`${v} ${unit}`, bestName] as [string, string]}
              labelFormatter={(l) => `תאריך: ${l}`}
            />
            <Line
              type="monotone"
              dataKey="oneRM"
              stroke={SECONDARY}
              strokeWidth={2}
              dot={{ r: 2.5, fill: SECONDARY, strokeWidth: 0 }}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
