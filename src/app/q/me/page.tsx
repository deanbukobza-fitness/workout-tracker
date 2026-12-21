import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Search } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { getQrAccess } from '@/lib/qr-access'
import { tapPill } from '@/components/kiosk/tap-styles'
import ExerciseChoice from '@/components/kiosk/ExerciseChoice'

// Today's workout for the athlete this phone remembers, station by station
// (exercises with equipment only), and any other exercise through search
export default async function QrMePage() {
  const access = await getQrAccess()
  if (!access) redirect('/q/studio')
  if (!access.athleteId) redirect('/q/studio/phone')

  const athlete = await prisma.user.findUnique({
    where: { id: access.athleteId },
    select: { name: true, role: true, isActive: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) redirect('/q/studio/switch')

  return (
    <ExerciseChoice
      athleteId={access.athleteId}
      athleteName={athlete.name}
      basePath="/q/me"
      back={{ href: '/q/studio/switch', label: 'זו לא את? החליפי משתמשת', plain: true }}
      wholePlan
      listTitle="תרגילים לבניית התקדמות"
      footer={
        <div className="flex justify-center">
          <Link href="/q/me/search" className={`${tapPill} text-base`}>
            <Search size={18} />
            תרגיל אחר
          </Link>
        </div>
      }
    />
  )
}
