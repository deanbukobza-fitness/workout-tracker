import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { getSearchableExercises } from '@/lib/key-exercises'
import { getQrAccess } from '@/lib/qr-access'
import { tapPill } from '@/components/kiosk/tap-styles'
import ExerciseSearch from '@/components/kiosk/ExerciseSearch'

// Any exercise she can progress in - active, with equipment - beyond today's
// workout
export default async function QrExerciseSearchPage() {
  const access = await getQrAccess()
  if (!access) redirect('/q/studio')
  if (!access.athleteId) redirect('/q/studio/phone')

  const exercises = await getSearchableExercises()

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-xl mx-auto px-5 py-8 space-y-6">
        <Link href="/q/me" className={`${tapPill} text-sm`}>
          <ChevronRight size={18} />
          חזרה לתוכנית של היום
        </Link>
        <h1 className="text-2xl font-semibold text-center">איזה תרגיל?</h1>
        <ExerciseSearch exercises={exercises} basePath="/q/me" />
      </div>
    </div>
  )
}
