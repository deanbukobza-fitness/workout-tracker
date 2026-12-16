import Link from 'next/link'
import { CheckCircle2, ChevronRight, CircleDashed } from 'lucide-react'
import { listStrengthClasses } from '@/lib/boostapp'
import { getClassReport, type ClassReportRow } from '@/lib/class-report'

type Props = {
  params: Promise<{ classId: string }>
  searchParams: Promise<{ date?: string }>
}

const dayLabel = (date: string) =>
  new Intl.DateTimeFormat('he-IL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'numeric' }).format(
    new Date(`${date}T12:00:00Z`)
  )

// One class: who was booked into it (from BoostApp), and who logged that day
// - not logged first. Guarded by the admin layout.
export default async function AdminClassPage({ params, searchParams }: Props) {
  const { classId } = await params
  const { date = '' } = await searchParams
  const id = Number(classId)
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
  const back = validDate ? `/admin?date=${date}` : '/admin'

  let rows: ClassReportRow[] | null = null
  let title = 'שיעור'
  if (id && validDate) {
    try {
      const [report, classes] = await Promise.all([getClassReport(id, date), listStrengthClasses(date)])
      rows = report
      const cls = classes.find((c) => c.id === id)
      if (cls) title = `${cls.name}, ${cls.startTime}–${cls.endTime}`
    } catch {
      rows = null
    }
  }

  const notLogged = rows?.filter((r) => r.logged.length === 0) ?? []
  const logged = rows?.filter((r) => r.logged.length > 0) ?? []

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Link href={back} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronRight size={16} />
        חזרה ללוח הבקרה
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {validDate && <p className="mt-1 text-sm text-muted-foreground">{dayLabel(date)}</p>}
      </div>

      {rows === null ? (
        <p className="rounded-lg border border-border p-6 text-center text-destructive">
          לא הצלחתי לקרוא את השיעור מבוסט, נסה לרענן
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-border p-6 text-center text-muted-foreground">
          אין מתאמנות רשומות לשיעור הזה
        </p>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-semibold">
              <CircleDashed size={18} className="text-destructive" />
              לא הזינו ({notLogged.length})
            </h2>
            {notLogged.length === 0 ? (
              <p className="text-sm text-muted-foreground">כולן הזינו</p>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {notLogged.map((r, i) => (
                  <div key={`${r.athleteId ?? r.name}-${i}`} className="flex items-center justify-between p-3">
                    <AthleteName row={r} />
                    {!r.athleteId && <span className="text-xs text-muted-foreground">לא במערכת</span>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-semibold">
              <CheckCircle2 size={18} className="text-success" />
              הזינו ({logged.length})
            </h2>
            {logged.length === 0 ? (
              <p className="text-sm text-muted-foreground">אף אחת עוד לא הזינה</p>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {logged.map((r, i) => (
                  <div key={`${r.athleteId ?? r.name}-${i}`} className="space-y-1 p-3">
                    <AthleteName row={r} />
                    {r.logged.map((e, j) => (
                      <div key={j} className="text-sm text-muted-foreground">
                        {e.exerciseName}: <span className="text-foreground tabular-nums">{e.performance}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function AthleteName({ row }: { row: ClassReportRow }) {
  return row.athleteId ? (
    <Link href={`/admin/athletes/${row.athleteId}`} className="font-medium hover:underline">
      {row.name}
    </Link>
  ) : (
    <span className="font-medium">{row.name}</span>
  )
}
