import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'
import { formatPerformanceWithTotal } from '@/lib/equipment'
import { Badge } from '@/components/ui/badge'
import DeleteSessionsButton from './DeleteSessionsButton'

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
      exercise: { select: { name: true } },
      sets: { orderBy: { setNumber: 'asc' } },
    },
  })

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
