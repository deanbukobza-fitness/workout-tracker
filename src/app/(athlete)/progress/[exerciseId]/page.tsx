import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { assignLevel, computeDistribution, SHOW_LEVELS } from '@/lib/level-utils'
import { ageFromBirthDate, formatDate } from '@/lib/date-utils'
import {
  equipmentShortLabel,
  formatPerformanceWithTotal,
  kindOfSet,
  primaryKind,
  recordGroup,
  setScore,
  setVolume,
  type SetPerformance,
} from '@/lib/equipment'
import LevelIndicator from '@/components/progress/LevelIndicator'
import ProgressCharts from '@/components/progress/ProgressCharts'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

type Params = { params: Promise<{ exerciseId: string }> }

export default async function ExerciseProgressPage({ params }: Params) {
  const session = await getSession()
  if (!session) redirect('/login')

  const { exerciseId } = await params

  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    include: {
      benchmarks: { orderBy: { levelOrder: 'asc' }, include: { points: true, agePoints: true } },
    },
  })
  if (!exercise) redirect('/progress')

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { bodyweightKg: true, birthDate: true },
  })
  const myAge = me?.birthDate ? ageFromBirthDate(me.birthDate) : null

  const score = (s: SetPerformance) => setScore(exercise, s)
  const group = (s: SetPerformance) => recordGroup(exercise, s)

  const allSessions = await prisma.workoutSession.findMany({
    where: { userId: session.user.id, exerciseId },
    include: { sets: { orderBy: { setNumber: 'asc' } } },
    orderBy: { loggedAt: 'asc' },
  })

  // Records are kept per group (kind of work, and per equipment unless the
  // exercise compares by total load). The page follows the group of her
  // latest set - what she's doing now - and lists her record in every group.
  const allSets = allSessions.flatMap((s) => s.sets.map((set) => ({ ...set, loggedAt: s.loggedAt })))
  const latestSet = allSets[allSets.length - 1]
  const focusGroup = latestSet ? group(latestSet) : null
  const kind = latestSet ? kindOfSet(latestSet) : primaryKind(exercise)

  const recordsByGroup = new Map<string, (typeof allSets)[number]>()
  for (const set of allSets) {
    const current = recordsByGroup.get(group(set))
    if (!current || score(set) >= score(current)) recordsByGroup.set(group(set), set)
  }
  const records = Array.from(recordsByGroup.entries())

  // My sessions - only sets in the focused group, with volume and best score
  // worked out from the sets themselves, so kg history never mixes into reps
  // and dumbbells never mix into a bar
  const mySessions = allSessions
    .map((s) => {
      const sets = s.sets.filter((set) => group(set) === focusGroup)
      const bestSet = sets.reduce<(typeof sets)[number] | null>(
        (best, set) => (!best || score(set) > score(best) ? set : best),
        null
      )
      return {
        ...s,
        sets,
        bestSet,
        totalVolume: sets.reduce((sum, set) => sum + setVolume(exercise, set), 0),
        estimated1RM: bestSet ? score(bestSet) : 0,
      }
    })
    .filter((s) => s.bestSet)

  const myBest1RM = mySessions.length > 0 ? Math.max(...mySessions.map((s) => s.estimated1RM)) : 0
  // Levels are kg thresholds for the exercise's main equipment
  const showLevel =
    SHOW_LEVELS &&
    kind === 'WEIGHT' &&
    (exercise.compareByTotal ||
      !latestSet?.equipment ||
      latestSet.equipment === exercise.equipment[0])
  const myLevel = assignLevel(myBest1RM, exercise.benchmarks, me?.bodyweightKg, myAge)

  // Studio distribution
  const allAthletesSessions = await prisma.workoutSession.groupBy({
    by: ['userId'],
    where: { exerciseId },
    _max: { estimated1RM: true },
  })
  const athleteUsers = await prisma.user.findMany({
    where: { id: { in: allAthletesSessions.map((a) => a.userId) } },
    select: { id: true, bodyweightKg: true, birthDate: true },
  })
  const athleteById = new Map(athleteUsers.map((u) => [u.id, u]))
  const athletes = allAthletesSessions.map((a) => {
    const athlete = athleteById.get(a.userId)
    return {
      best1RM: a._max.estimated1RM ?? 0,
      bodyweightKg: athlete?.bodyweightKg,
      ageYears: athlete?.birthDate ? ageFromBirthDate(athlete.birthDate) : null,
    }
  })
  const distribution = computeDistribution(athletes, exercise.benchmarks)

  const sessionData = mySessions.map((s) => ({
    id: s.id,
    loggedAt: s.loggedAt.toISOString(),
    totalVolume: s.totalVolume,
    estimated1RM: s.estimated1RM,
    isVolumePR: s.isVolumePR,
  }))

  return (
    <div className="px-5 pt-6 pb-6 space-y-6 max-w-xl mx-auto">
      <Link
        href="/progress"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground pt-2"
      >
        <ChevronRight size={16} />
        חזרה
      </Link>

      <h1 className="text-2xl font-semibold">{exercise.name}</h1>

      {/* Level indicator - levels are kg thresholds, so weighted work only */}
      {showLevel && (
        <LevelIndicator
          myLevel={myLevel}
          myBest1RM={myBest1RM}
          distribution={distribution}
          totalStudioAthletes={athletes.length}
        />
      )}

      {records.length > 0 && (
        <div className="rounded-2xl border border-pr/40 bg-pr-soft px-5 py-4">
          <div className="text-xs text-muted-foreground mb-2 text-center">
            {records.length > 1 ? 'השיאים שלך בתרגיל הזה' : 'השיא שלך בתרגיל הזה'}
          </div>
          <div className="space-y-2">
            {records.map(([key, set]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <span className="text-lg font-semibold text-pr-foreground">
                  {formatPerformanceWithTotal(set)}
                  {records.length > 1 && set.equipment && (
                    <span className="ms-1.5 text-sm font-normal text-muted-foreground">
                      · {equipmentShortLabel(set.equipment)}
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {formatDate(set.loggedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === 'BAND' ? (
        /* A band colour doesn't plot on a chart - list what she did instead */
        <div className="rounded-2xl border border-border bg-card">
          <h3 className="font-semibold px-5 pt-5 pb-3">האימונים האחרונים</h3>
          {mySessions.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">עוד אין נתונים</p>
          ) : (
            <div className="divide-y divide-border">
              {[...mySessions]
                .reverse()
                .slice(0, 10)
                .map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="text-muted-foreground">{formatDate(s.loggedAt)}</span>
                    <span className="font-medium">
                      {formatPerformanceWithTotal(s.bestSet!)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-border p-5 bg-card">
          <h3 className="font-semibold mb-4">גרף התקדמות</h3>
          <ProgressCharts sessions={sessionData} mode={kind === 'WEIGHT' ? 'weight' : 'reps'} />
        </div>
      )}

      {/* Link to log this exercise */}
      <Link
        href={`/log/${exerciseId}`}
        className="block w-full text-center rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground py-3.5 font-medium transition-colors"
      >
        אמני עכשיו
      </Link>
    </div>
  )
}
