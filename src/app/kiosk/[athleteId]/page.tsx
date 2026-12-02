import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { getTodaysKeyExercises } from '@/lib/key-exercises'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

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

  const keyExercises = await getTodaysKeyExercises()

  return (
    <div className="min-h-screen bg-background"><div className="max-w-xl mx-auto px-5 py-8">
      <Link
        href="/kiosk"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <ChevronRight size={16} />
        חזרה לבחירת מתאמנת
      </Link>

      <h1 className="text-2xl font-semibold text-center mb-2">היי {athlete.name.trim().split(/\s+/)[0]}!</h1>
      <p className="text-center text-muted-foreground mb-8">איזה תרגיל מתחילות?</p>

      {keyExercises.length === 0 ? (
        <p className="text-muted-foreground text-center">לא הוגדרו תרגילי מפתח להיום</p>
      ) : (
        <div className="flex flex-col gap-4">
          {keyExercises.map(({ slot, exercise }) => (
            <Link
              key={slot}
              href={`/kiosk/${athlete.id}/${exercise.id}`}
              className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card hover:bg-secondary transition-colors py-10 px-4"
            >
              <span className="text-xs tracking-wide text-muted-foreground mb-2">תרגיל {slot}</span>
              <span className="text-xl font-semibold text-center">{exercise.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div></div>
  )
}
