import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import { getLiveClasses, type KioskClass } from '@/lib/boostapp'
import AthletePicker from './AthletePicker'
import Logo from '@/components/shared/Logo'

export default async function KioskPage() {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') redirect('/dashboard')

  let liveClasses: KioskClass[] = []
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
          <Logo priority className="mx-auto mb-4 h-auto w-52" />
          {liveClasses.length > 0 ? (
            <p className="text-muted-foreground">
              {liveClasses[0].inProgress
                ? `מתקיים עכשיו: ${liveClasses[0].name} (${liveClasses[0].startTime}–${liveClasses[0].endTime})`
                : `${liveClasses[0].name} (${liveClasses[0].startTime}) · הסתיים ב-${liveClasses[0].endTime}`}
            </p>
          ) : (
            <p className="text-muted-foreground">אין שיעור כוח פעיל כרגע</p>
          )}
          <p className="text-sm text-muted-foreground">בחרי את השם שלך כדי להתחיל להזין אימון</p>
        </div>

        <AthletePicker liveClassIds={liveClasses.map((c) => c.id)} />
      </div>
    </div>
  )
}
