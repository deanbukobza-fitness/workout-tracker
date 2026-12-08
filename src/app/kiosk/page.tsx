import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import { getLiveClasses, jerusalemNow, type BoostClass } from '@/lib/boostapp'
import KioskApp from './KioskApp'
import { getTodaysKeyExercises } from '@/lib/key-exercises'
import Logo from '@/components/shared/Logo'
import QrCard from '@/components/kiosk/QrCard'

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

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

  const keyExercises = await getTodaysKeyExercises()

  // The phone code is tied to the class(es) live now, so it only shows then
  const now = toMinutes(jerusalemNow().time)
  const minutesLeft =
    liveClasses.length > 0 ? Math.max(...liveClasses.map((c) => toMinutes(c.endTime))) - now : 0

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
        <QrCard classIds={liveClasses.map((c) => c.id)} minutesLeft={minutesLeft} />
      )}
    </>
  )

  return (
    <KioskApp
      header={header}
      liveClassIds={liveClasses.map((c) => c.id)}
      keyExercises={keyExercises.map(({ slot, exercise }) => ({
        slot,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
      }))}
    />
  )
}
