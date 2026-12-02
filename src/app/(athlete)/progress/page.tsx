import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { BarChart2 } from 'lucide-react'
import { primaryKind } from '@/lib/equipment'

export default async function ProgressPage() {
  const session = await getSession()
  if (!session) return null

  // Find all exercises the athlete has logged
  const logged = await prisma.workoutSession.groupBy({
    by: ['exerciseId'],
    where: { userId: session.user.id },
    _count: { id: true },
    _max: { loggedAt: true, estimated1RM: true, totalVolume: true },
  })

  const exerciseIds = logged.map((l) => l.exerciseId)
  const exercises = await prisma.exercise.findMany({
    where: { id: { in: exerciseIds } },
    select: { id: true, name: true, equipment: true },
  })
  const exerciseMap = Object.fromEntries(exercises.map((e) => [e.id, e]))

  return (
    <div className="px-5 pt-8 pb-6 space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-semibold">התקדמות שלי</h1>

      {logged.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BarChart2 size={28} strokeWidth={1.5} className="mx-auto mb-3" />
          <p>עוד לא הזנת אימונים.</p>
          <Link href="/log" className="mt-2 inline-block text-sm text-primary hover:underline">
            התחלי אימון ראשון
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {logged.map((l) => {
            const ex = exerciseMap[l.exerciseId]
            if (!ex) return null
            const kind = primaryKind(ex)
            const best = l._max.estimated1RM ?? 0
            return (
              <Link
                key={l.exerciseId}
                href={`/progress/${l.exerciseId}`}
                className="block px-4 py-4 hover:bg-secondary transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{ex.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {l._count.id} אימונים
                    </div>
                  </div>
                  {/* A band score isn't a number that means anything on its own */}
                  {kind !== 'BAND' && (
                    <div className="text-left">
                      <div className="text-sm font-medium tabular-nums">
                        {kind === 'WEIGHT' ? `${best.toFixed(1)} ק״ג 1RM` : `${best.toFixed(0)} חזרות`}
                      </div>
                      <div className="text-xs text-muted-foreground">הטוב ביותר</div>
                    </div>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
