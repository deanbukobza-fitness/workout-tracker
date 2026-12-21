import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import { getLiveClasses, type BoostClass } from '@/lib/boostapp'
import KioskApp from './KioskApp'
import { getSearchableExercises, getTodaysExerciseList } from '@/lib/key-exercises'
import Logo from '@/components/shared/Logo'
import QrCard from '@/components/kiosk/QrCard'

export default async function KioskPage() {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') redirect('/dashboard')

  let liveClasses: BoostClass[] = []
  try {
    liveClasses = await getLiveClasses()
  } catch {
    // BoostApp not configured or temporarily unreachable - the kiosk still
    // works for logging, just without the "current class" label
  }

  // Today's workout (exercises with equipment), and every exercise for search
  const [exerciseList, searchable] = await Promise.all([getTodaysExerciseList(), getSearchableExercises()])

  // Rendered once here; the screens after it run in the browser (KioskApp)
  const header = (
    <>
      <div className="text-center space-y-2">
        <Logo priority className="mx-auto mb-4 h-auto w-52" />
        {liveClasses.length > 0 ? (
          <p className="text-muted-foreground">
            מתקיים עכשיו:{' '}
            {liveClasses.map((c) => `${c.name} (${c.startTime}–${c.endTime})`).join(', ')}
          </p>
        ) : (
          <p className="text-muted-foreground">אין שיעור כוח פעיל כרגע</p>
        )}
        <p className="text-sm text-muted-foreground">בחרי את השם שלך כדי להתחיל להזין אימון</p>
      </div>

      {liveClasses.length > 0 && (
        <QrCard />
      )}
    </>
  )

  return (
    <KioskApp
      header={header}
      liveClassIds={liveClasses.map((c) => c.id)}
      exercises={exerciseList.map(({ slot, caption, exercise }) => ({
        slot,
        caption,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
      }))}
      searchable={searchable}
    />
  )
}
