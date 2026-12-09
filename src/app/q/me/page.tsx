import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getQrAccess } from '@/lib/qr-access'
import ExerciseChoice from '@/components/kiosk/ExerciseChoice'

// Today's key exercises for the athlete this phone remembers
export default async function QrMePage() {
  const access = await getQrAccess()
  if (!access) redirect('/q/expired')
  if (!access.athleteId) redirect('/q/pick')

  const athlete = await prisma.user.findUnique({
    where: { id: access.athleteId },
    select: { name: true, role: true, isActive: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) redirect('/q/pick')

  return (
    <ExerciseChoice
      athleteId={access.athleteId}
      athleteName={athlete.name}
      basePath="/q/me"
      back={{ href: '/q/pick', label: 'זו לא את? החליפי משתמשת' }}
    />
  )
}
