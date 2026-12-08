import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { tapCard, tapPill } from '@/components/kiosk/tap-styles'
import { getTodaysKeyExercises } from '@/lib/key-exercises'

interface Props {
  athleteName: string
  // Each exercise links to `${basePath}/${exerciseId}`
  basePath: string
  back: { href: string; label: string }
}

// "Hi <first name>, which exercise?" - today's key exercises, shared by the
// kiosk and the phone (QR) flow
export default async function ExerciseChoice({ athleteName, basePath, back }: Props) {
  const keyExercises = await getTodaysKeyExercises()

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-xl mx-auto px-5 py-8">
        <Link href={back.href} className={`${tapPill} mb-6 text-sm`}>
          <ChevronRight size={18} />
          {back.label}
        </Link>

        <h1 className="text-2xl font-semibold text-center mb-2">
          היי {athleteName.trim().split(/\s+/)[0]}!
        </h1>
        <p className="text-center text-muted-foreground mb-8">איזה תרגיל מתחילות?</p>

        {keyExercises.length === 0 ? (
          <p className="text-muted-foreground text-center">לא הוגדרו תרגילי מפתח להיום</p>
        ) : (
          <div className="flex flex-col gap-4">
            {keyExercises.map(({ slot, exercise }) => (
              <Link
                key={slot}
                href={`${basePath}/${exercise.id}`}
                className={`${tapCard} flex items-center gap-4 py-8 px-5`}
              >
                <div className="flex-1 text-center">
                  <span className="block text-xs tracking-wide text-muted-foreground mb-2">תרגיל {slot}</span>
                  <span className="block text-xl font-semibold">{exercise.name}</span>
                </div>
                {/* Points forward (left, in RTL) - this card leads somewhere */}
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <ChevronLeft size={22} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
