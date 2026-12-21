import { redirect } from 'next/navigation'
import { getQrAccess } from '@/lib/qr-access'
import SharedLogger from '@/components/kiosk/SharedLogger'

type Params = { params: Promise<{ exerciseId: string }> }

// The logger on her own phone - same screen as the kiosk
export default async function QrExercisePage({ params }: Params) {
  const access = await getQrAccess()
  if (!access) redirect('/q/studio')
  if (!access.athleteId) redirect('/q/studio/phone')

  const { exerciseId } = await params

  return (
    <SharedLogger
      athleteId={access.athleteId}
      exerciseId={exerciseId}
      backHref="/q/me"
      finishHref="/q/me"
      missingAthleteHref="/q/studio/switch"
    />
  )
}
