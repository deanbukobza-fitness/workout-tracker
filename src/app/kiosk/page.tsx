import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import { getLiveClasses, type BoostClass } from '@/lib/boostapp'
import AthletePicker from './AthletePicker'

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

  return (
    <div className="min-h-screen bg-background px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="text-3xl font-light tracking-[0.25em] text-primary">REVIVE</div>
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

        <AthletePicker liveClassId={liveClasses.length === 1 ? liveClasses[0].id : null} />
      </div>
    </div>
  )
}
