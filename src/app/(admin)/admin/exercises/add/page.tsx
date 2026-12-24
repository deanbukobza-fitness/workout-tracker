import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { listBuilderExercises, type BuilderExercise } from '@/lib/workout-builder'
import AddFromBuilderList from './AddFromBuilderList'

export const dynamic = 'force-dynamic'

export default async function AddFromBuilderPage() {
  let remote: BuilderExercise[] = []
  let error: string | null = null
  try {
    remote = await listBuilderExercises()
  } catch (err) {
    error = (err as Error).message
  }

  const local = await prisma.exercise.findMany({
    where: { externalId: { in: remote.map((e) => e.id) } },
    select: { id: true, externalId: true, isActive: true },
  })
  const byExternal = new Map(local.map((e) => [e.externalId!, e]))
  const items = remote.map((e) => {
    const mine = byExternal.get(e.id)
    return {
      externalId: e.id,
      name: e.name,
      status: (!mine ? 'new' : mine.isActive ? 'active' : 'hidden') as 'new' | 'active' | 'hidden',
      localId: mine?.id ?? null,
    }
  })

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Link
        href="/admin/exercises"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronRight size={16} />
        תרגילים
      </Link>
      <div>
        <h1 className="text-2xl font-bold">הוספה מתוכנת הבנייה</h1>
        <p className="text-sm text-muted-foreground mt-1">
          בוחרים תרגיל מהמאגר של תוכנת הבנייה ומוסיפים אותו. אחרי ההוספה נפתח מסך העריכה, ושם בוחרים סוג ציוד ומגדירים רמות.
        </p>
      </div>
      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          לא הצלחנו לטעון את התרגילים מתוכנת הבנייה: {error}
        </div>
      ) : (
        <AddFromBuilderList items={items} />
      )}
    </div>
  )
}
