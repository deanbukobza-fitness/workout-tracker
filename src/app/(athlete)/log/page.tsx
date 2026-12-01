import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getTodaysKeyExercises } from '@/lib/key-exercises'
import Link from 'next/link'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

export default async function LogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  await getSession()

  const { q } = await searchParams

  const [keyExercises, allExercises] = await Promise.all([
    getTodaysKeyExercises(),
    prisma.exercise.findMany({
      where: {
        isActive: true,
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      orderBy: { name: 'asc' },
    }),
  ])

  const keyIds = new Set(keyExercises.map((k) => k.exercise.id))

  return (
    <div className="px-5 pt-8 pb-6 space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-semibold">בחרי תרגיל</h1>

      {/* Search */}
      <div className="relative">
        <Search className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
        <form>
          <Input
            name="q"
            defaultValue={q}
            placeholder="חפשי תרגיל..."
            className="pe-10"
          />
        </form>
      </div>

      {/* Key exercises (always shown) */}
      {!q && keyExercises.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">תרגילי היום</h2>
          <div className="space-y-2">
            {keyExercises.map(({ slot, exercise }) => (
              <Link
                key={slot}
                href={`/log/${exercise.id}`}
                className="flex items-center justify-between rounded-xl border border-primary/30 bg-card px-4 py-3.5 hover:bg-secondary transition-colors"
              >
                <span className="font-semibold">{exercise.name}</span>
                <span className="text-xs font-medium text-primary">מפתח</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* All exercises */}
      <section>
        <h2 className="text-sm font-medium text-muted-foreground mb-3">
          {q ? `תוצאות עבור "${q}"` : 'כל התרגילים'}
        </h2>
        <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {allExercises.map((exercise) => (
            <Link
              key={exercise.id}
              href={`/log/${exercise.id}`}
              className="flex items-center justify-between px-4 py-3.5 hover:bg-secondary transition-colors"
            >
              <span className="font-medium">{exercise.name}</span>
              {keyIds.has(exercise.id) && (
                <span className="text-xs font-medium text-primary">מפתח</span>
              )}
            </Link>
          ))}
          {allExercises.length === 0 && (
            <p className="text-muted-foreground text-sm text-center py-4">
              לא נמצאו תרגילים
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
