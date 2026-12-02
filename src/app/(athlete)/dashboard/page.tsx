import { volumeUnit } from '@/lib/equipment'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { currentMonthKey, hebrewMonthLabel, formatDate } from '@/lib/date-utils'
import { getTodaysKeyExercises } from '@/lib/key-exercises'
import Link from 'next/link'
import { Trophy, ChevronLeft, Dumbbell } from 'lucide-react'

export default async function DashboardPage() {
  const session = await getSession()
  if (!session) return null

  const monthKey = currentMonthKey()
  const keyExercises = await getTodaysKeyExercises()

  const recentSessions = await prisma.workoutSession.findMany({
    where: { userId: session.user.id },
    include: { exercise: true },
    orderBy: { loggedAt: 'desc' },
    take: 5,
  })

  return (
    <div className="px-5 pt-8 pb-6 space-y-8 max-w-xl mx-auto">
      <header>
        <p className="text-sm text-muted-foreground">{hebrewMonthLabel(monthKey)}</p>
        <h1 className="text-2xl font-semibold mt-1">שלום, {session.user.name}</h1>
      </header>

      <section>
        {keyExercises.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            לא הוגדרו תרגילי מפתח להיום
          </div>
        ) : (
          <Link
            href="/log/today"
            className="group block rounded-2xl bg-primary p-6 text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80">האימון של היום</p>
                <p className="text-xl font-semibold mt-1">
                  {keyExercises.map((k) => k.exercise.name).join(' · ')}
                </p>
              </div>
              <ChevronLeft size={22} className="opacity-80 transition-transform group-hover:-translate-x-1" />
            </div>
          </Link>
        )}
      </section>

      <section>
        <h2 className="text-sm font-medium text-muted-foreground mb-3">פעילות אחרונה</h2>
        {recentSessions.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <Dumbbell size={28} strokeWidth={1.5} className="mx-auto mb-3 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">עוד לא הזנת אימונים</p>
            <Link href="/log" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
              התחילי אימון ראשון
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {recentSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <div className="font-medium text-sm">{s.exercise.name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{formatDate(s.loggedAt)}</div>
                </div>
                <div className="flex items-center gap-2.5">
                  {s.isVolumePR && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pr-soft px-2 py-0.5 text-xs font-medium text-pr-foreground">
                      <Trophy size={11} />
                      שיא
                    </span>
                  )}
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {s.totalVolume.toFixed(0)} {volumeUnit(s.exercise.equipment)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
