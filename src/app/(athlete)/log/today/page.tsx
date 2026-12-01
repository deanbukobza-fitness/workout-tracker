import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import { getTodaysKeyExercises } from '@/lib/key-exercises'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export default async function TodayKeyExercisesPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const keyExercises = await getTodaysKeyExercises()

  return (
    <div className="max-w-xl mx-auto p-4">
      <Link
        href="/dashboard"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <ChevronRight size={16} />
        חזרה
      </Link>

      <h1 className="text-2xl font-semibold text-center mb-8">איזה תרגיל מתחילות?</h1>

      {keyExercises.length === 0 ? (
        <p className="text-muted-foreground text-center">לא הוגדרו תרגילי מפתח להיום</p>
      ) : (
        <div className="flex flex-col gap-4">
          {keyExercises.map(({ slot, exercise }) => (
            <Link
              key={slot}
              href={`/log/today/${exercise.id}`}
              className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card hover:bg-secondary transition-colors py-10 px-4"
            >
              <span className="text-xs tracking-wide text-muted-foreground mb-2">תרגיל {slot}</span>
              <span className="text-xl font-semibold text-center">{exercise.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
