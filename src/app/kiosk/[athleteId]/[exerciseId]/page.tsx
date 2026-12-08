import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import SharedLogger from '@/components/kiosk/SharedLogger'

type Params = { params: Promise<{ athleteId: string; exerciseId: string }> }

export default async function KioskExercisePage({ params }: Params) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') redirect('/dashboard')

  const { athleteId, exerciseId } = await params

  return (
    <SharedLogger
      athleteId={athleteId}
      exerciseId={exerciseId}
      source="KIOSK"
      backHref={`/kiosk/${athleteId}`}
      finishHref="/kiosk"
      missingAthleteHref="/kiosk"
      // The iPad is shared: free it up for the next athlete on its own
      autoReturnSeconds={8}
    />
  )
}
