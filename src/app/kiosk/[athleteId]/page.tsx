import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import ExerciseChoice from '@/components/kiosk/ExerciseChoice'

type Params = { params: Promise<{ athleteId: string }> }

export default async function KioskAthletePage({ params }: Params) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') redirect('/dashboard')

  const { athleteId } = await params
  const athlete = await prisma.user.findUnique({
    where: { id: athleteId },
    select: { id: true, name: true, role: true, isActive: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) redirect('/kiosk')

  return (
    <ExerciseChoice
      athleteId={athlete.id}
      athleteName={athlete.name}
      basePath={`/kiosk/${athlete.id}`}
      back={{ href: '/kiosk', label: 'חזרה לבחירת מתאמנת' }}
      wholePlan
      listTitle="תרגילים לבניית התקדמות"
    />
  )
}
