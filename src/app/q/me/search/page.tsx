import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { getQrAccess } from '@/lib/qr-access'
import { tapPill } from '@/components/kiosk/tap-styles'
import ExerciseSearch from './ExerciseSearch'

// Any exercise she can progress in - active, with equipment - beyond today's
// workout
export default async function QrExerciseSearchPage() {
  const access = await getQrAccess()
  if (!access) redirect('/q/studio')
  if (!access.athleteId) redirect('/q/studio/phone')

  const exercises = await prisma.exercise.findMany({
    where: { isActive: true, NOT: { equipment: { isEmpty: true } } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-xl mx-auto px-5 py-8 space-y-6">
        <Link href="/q/me" className={`${tapPill} text-sm`}>
          <ChevronRight size={18} />
          חזרה לתוכנית של היום
        </Link>
        <h1 className="text-2xl font-semibold text-center">איזה תרגיל?</h1>
        <ExerciseSearch exercises={exercises} />
      </div>
    </div>
  )
}
