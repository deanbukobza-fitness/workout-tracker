import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'
import { formatPerformanceWithTotal } from '@/lib/equipment'
import { Badge } from '@/components/ui/badge'
import DeleteSessionsButton from './DeleteSessionsButton'
import AthleteProgressChart from '@/components/progress/AthleteProgressChart'
import { summarizeProgress, type ExerciseProgress } from '@/lib/progress-summary'
import { Minus, Trophy, TrendingDown, TrendingUp } from 'lucide-react'

type Params = { params: Promise<{ id: string }> }

const SOURCE_LABEL: Record<string, string> = { SELF: 'אפליקציה', KIOSK: 'קיוסק', QR: 'טלפון (QR)' }

// An athlete's logged workouts, newest first, with deleting one or all -
// for clearing test entries and fixing mistakes. Guarded by the admin layout.
export default async function AdminAthletePerformancePage({ params }: Params) {
  const { id } = await params
  const athlete = await prisma.user.findUnique({
    where: { id },
    select: { name: true, role: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE') redirect('/admin/athletes')

  const sessions = await prisma.workoutSession.findMany({
    where: { userId: id },
    orderBy: { loggedAt: 'desc' },
    include: {
      exercise: {
        select: { id: true, name: true, equipment: true, bandAssists: true, compareByTotal: true },
      },
      sets: { orderBy: { setNumber: 'asc' } },
    },
  })
  const progress = summarizeProgress(sessions)

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Link
        href="/admin/athletes"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronRight size={16} />
        חזרה לרשימת המתאמנות
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">הביצועים של {athlete.name}</h1>
        <DeleteSessionsButton
          mode="all"
          athleteId={id}
          athleteName={athlete.name}
          count={sessions.length}
        />
      </div>

      {progress.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">התקדמות</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {progress.map((p) => (
              <div key={p.exerciseId} className="space-y-2 rounded-lg border border-border bg-card p-4">
                <div>
                  <div className="font-medium">{p.exerciseName}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Trophy size={12} className="text-pr" />
                    השיא: <span className="text-foreground tabular-nums">{p.best}</span>
                  </div>
                </div>
                {(p.thisMonth || p.lastMonth) && (
                  <div className="flex items-start gap-1.5 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs">
                    <TrendIcon trend={p.trend} />
                    <div className="space-y-0.5">
                      <div>
                        החודש:{' '}
                        <span className="tabular-nums">{p.thisMonth?.label ?? 'לא התאמנה'}</span>
                      </div>
                      <div className="text-muted-foreground">
                        חודש קודם: <span className="tabular-nums">{p.lastMonth?.label ?? 'לא התאמנה'}</span>
                      </div>
                    </div>
                  </div>
                )}
                {p.points.length > 1 ? (
                  <AthleteProgressChart points={p.points} unit={p.unit} />
                ) : (
                  <p className="text-xs text-muted-foreground">אימון אחד עד עכשיו, הגרף יופיע מהאימון השני</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {sessions.length > 0 && <h2 className="text-lg font-semibold">כל הביצועים</h2>}

      {sessions.length === 0 ? (
        <p className="rounded-lg border border-border p-6 text-center text-muted-foreground">
          אין ביצועים שמורים
        </p>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {sessions.map((s) => {
            const label = `${s.exercise.name}, ${formatDate(s.loggedAt)}`
            return (
              <div key={s.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.exercise.name}</span>
                    <Badge className="bg-muted text-muted-foreground border-transparent">
                      {SOURCE_LABEL[s.source] ?? s.source}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.loggedAt.toLocaleString('he-IL', {
                      timeZone: 'Asia/Jerusalem',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <div className="text-sm">
                    {s.sets.length === 0
                      ? 'בלי סטים'
                      : s.sets.map((set) => formatPerformanceWithTotal(set)).join(' · ')}
                  </div>
                </div>
                <DeleteSessionsButton mode="one" sessionId={s.id} label={label} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TrendIcon({ trend }: { trend: ExerciseProgress['trend'] }) {
  if (trend === 'up') return <TrendingUp size={14} className="mt-0.5 shrink-0 text-success" />
  if (trend === 'down') return <TrendingDown size={14} className="mt-0.5 shrink-0 text-destructive" />
  return <Minus size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
}
