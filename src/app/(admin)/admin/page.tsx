import { formatPerformanceWithTotal, setScore } from '@/lib/equipment'
import { prisma } from '@/lib/prisma'
import { formatDate, shiftDate } from '@/lib/date-utils'
import { jerusalemNow, listStrengthClasses, type BoostClass } from '@/lib/boostapp'
import { getClassReport } from '@/lib/class-report'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CalendarDays, ChevronLeft, ChevronRight, Trophy, Users, UserCheck, UserX } from 'lucide-react'
import Link from 'next/link'

const dayLabel = (date: string) =>
  new Intl.DateTimeFormat('he-IL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'numeric' }).format(
    new Date(`${date}T12:00:00Z`)
  )

interface ClassRow {
  cls: BoostClass
  // null: hasn't started yet, or BoostApp couldn't be read
  counts: { logged: number; total: number } | null
}

// The day's strength classes, with how many of each logged - read live from
// BoostApp (classes aren't stored here)
async function loadClasses(date: string): Promise<ClassRow[] | 'error'> {
  const today = jerusalemNow()
  try {
    const classes = await listStrengthClasses(date)
    return await Promise.all(
      classes.map(async (cls) => {
        const started = date < today.date || (date === today.date && cls.startTime <= today.time)
        if (!started) return { cls, counts: null }
        try {
          const rows = await getClassReport(cls.id, date)
          return { cls, counts: { logged: rows.filter((r) => r.logged.length > 0).length, total: rows.length } }
        } catch {
          return { cls, counts: null }
        }
      })
    )
  } catch {
    return 'error'
  }
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { date: dateParam } = await searchParams
  const today = jerusalemNow().date
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today
  const now = new Date()
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const [recentPRs, athletes, classes] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { OR: [{ isRepMaxPR: true }, { isVolumePR: true }], loggedAt: { gte: sevenDaysAgo } },
      include: {
        user: { select: { name: true } },
        exercise: { select: { name: true, equipment: true, bandAssists: true, compareByTotal: true } },
        sets: { select: { weight: true, reps: true, bands: true, equipment: true } },
      },
      orderBy: { loggedAt: 'desc' },
      take: 10,
    }),
    prisma.user.findMany({
      where: { role: 'ATHLETE' },
      select: {
        id: true,
        name: true,
        email: true,
        workoutSessions: {
          orderBy: { loggedAt: 'desc' },
          take: 1,
          select: { loggedAt: true },
        },
      },
    }),
    loadClasses(date),
  ])

  const activeCount = athletes.filter(
    (a) => a.workoutSessions[0]?.loggedAt && a.workoutSessions[0].loggedAt >= fourteenDaysAgo
  ).length
  const inactiveCount = athletes.filter(
    (a) => a.workoutSessions[0]?.loggedAt && a.workoutSessions[0].loggedAt < fourteenDaysAgo
  ).length
  const newCount = athletes.filter((a) => !a.workoutSessions[0]).length

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">לוח בקרה</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <Users size={20} strokeWidth={1.5} className="mx-auto mb-1.5 text-muted-foreground" />
            <div className="text-2xl font-semibold tabular-nums">{athletes.length}</div>
            <div className="text-xs text-muted-foreground">סה״כ מתאמנות</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <UserCheck size={20} strokeWidth={1.5} className="mx-auto mb-1.5 text-success" />
            <div className="text-2xl font-semibold tabular-nums">{activeCount}</div>
            <div className="text-xs text-muted-foreground">פעילות (14 יום)</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <UserX size={20} strokeWidth={1.5} className="mx-auto mb-1.5 text-destructive" />
            <div className="text-2xl font-semibold tabular-nums">{inactiveCount}</div>
            <div className="text-xs text-muted-foreground">לא פעילות</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Trophy size={20} strokeWidth={1.5} className="mx-auto mb-1.5 text-pr" />
            <div className="text-2xl font-semibold tabular-nums">{recentPRs.length}</div>
            <div className="text-xs text-muted-foreground">שיאים (7 ימים)</div>
          </CardContent>
        </Card>
      </div>

      {/* Classes of a day: who came, who logged */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays size={16} className="text-primary" />
              שיעורים
            </CardTitle>
            <div className="flex items-center gap-1 text-sm">
              <Link
                href={`/admin?date=${shiftDate(date, -1)}`}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="יום קודם"
              >
                <ChevronRight size={18} />
              </Link>
              <span className="min-w-28 text-center font-medium">
                {date === today ? `היום, ${dayLabel(date)}` : dayLabel(date)}
              </span>
              {date < today ? (
                <Link
                  href={shiftDate(date, 1) === today ? '/admin' : `/admin?date=${shiftDate(date, 1)}`}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="יום הבא"
                >
                  <ChevronLeft size={18} />
                </Link>
              ) : (
                <span className="p-1.5 text-muted-foreground/30">
                  <ChevronLeft size={18} />
                </span>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {classes === 'error' ? (
            <p className="text-sm text-destructive">לא הצלחתי לקרוא את השיעורים מבוסט, נסה לרענן</p>
          ) : classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">אין שיעורי כוח ביום הזה</p>
          ) : (
            <div className="space-y-2">
              {classes.map(({ cls, counts }) => {
                const body = (
                  <>
                    <div className="flex items-center gap-3">
                      <span className="w-12 text-sm font-semibold tabular-nums">{cls.startTime}</span>
                      <div>
                        <div className="text-sm font-medium">{cls.name}</div>
                        {cls.coach?.name && <div className="text-xs text-muted-foreground">{cls.coach.name}</div>}
                      </div>
                    </div>
                    {counts ? (
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                            counts.logged === counts.total
                              ? 'bg-success-soft text-success'
                              : 'bg-muted text-foreground'
                          }`}
                        >
                          {counts.logged} מתוך {counts.total} הזינו
                        </span>
                        <ChevronLeft size={16} className="text-muted-foreground" />
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">עוד לא התחיל</span>
                    )}
                  </>
                )
                return counts ? (
                  <Link
                    key={cls.id}
                    href={`/admin/classes/${cls.id}?date=${date}`}
                    className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-muted"
                  >
                    {body}
                  </Link>
                ) : (
                  <div
                    key={cls.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 opacity-60"
                  >
                    {body}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent PRs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy size={16} className="text-pr" />
            שיאים אחרונים (7 ימים)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentPRs.length === 0 ? (
            <p className="text-muted-foreground text-sm">אין שיאים חדשים בשבוע האחרון</p>
          ) : (
            <div className="space-y-2">
              {recentPRs.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between rounded-lg bg-pr-soft p-3"
                >
                  <div>
                    <div className="font-medium text-sm">{pr.user.name}</div>
                    <div className="text-xs text-muted-foreground">{pr.exercise.name}</div>
                  </div>
                  <div className="text-left">
                    <div className="text-sm font-semibold text-pr-foreground tabular-nums">
                      {pr.sets.length > 0
                        ? formatPerformanceWithTotal(
                            pr.sets.reduce((a, b) => (setScore(pr.exercise, b) > setScore(pr.exercise, a) ? b : a))
                          )
                        : '—'}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDate(pr.loggedAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Inactive athletes */}
      {inactiveCount > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <UserX size={18} />
              מתאמנות לא פעילות (&gt;14 יום)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {athletes
                .filter(
                  (a) =>
                    a.workoutSessions[0]?.loggedAt &&
                    a.workoutSessions[0].loggedAt < fourteenDaysAgo
                )
                .map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3"
                  >
                    <div>
                      <div className="font-medium text-sm">{a.name}</div>
                      <div className="text-xs text-muted-foreground">{a.email}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {a.workoutSessions[0]
                        ? `אחרון: ${formatDate(a.workoutSessions[0].loggedAt)}`
                        : 'ללא אימונים'}
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
