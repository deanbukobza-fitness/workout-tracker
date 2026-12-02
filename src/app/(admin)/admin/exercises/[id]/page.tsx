import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import ExerciseForm from '@/components/admin/ExerciseForm'
import BenchmarkCurveSync from '@/components/admin/BenchmarkCurveSync'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import EquipmentSelect from '../EquipmentSelect'
import { primaryKind } from '@/lib/equipment'

type Params = { params: Promise<{ id: string }> }

export default async function EditExercisePage({ params }: Params) {
  const { id } = await params

  const exercise = await prisma.exercise.findUnique({
    where: { id },
    include: { benchmarks: { orderBy: { levelOrder: 'asc' } } },
  })
  if (!exercise) redirect('/admin/exercises')

  const weighted = primaryKind(exercise) === 'WEIGHT'

  const [pointCount, agePointCount] = await Promise.all([
    prisma.benchmarkPoint.count({ where: { benchmark: { exerciseId: id } } }),
    prisma.benchmarkAgePoint.count({ where: { benchmark: { exerciseId: id } } }),
  ])

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Link
        href="/admin/exercises"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronRight size={16} />
        חזרה לרשימה
      </Link>
      <h1 className="text-2xl font-bold">עריכת תרגיל: {exercise.name}</h1>
      <div className="rounded-lg border border-border bg-card p-4 space-y-2">
        <div className="text-sm font-medium">סוג הציוד</div>
        <EquipmentSelect
          key={`${exercise.equipment.join()}-${exercise.bandAssists}-${exercise.compareByTotal}`}
          exerciseId={exercise.id}
          equipment={exercise.equipment}
          bandAssists={exercise.bandAssists}
          compareByTotal={exercise.compareByTotal}
        />
        <p className="text-xs text-muted-foreground">
          אפשר לבחור כמה. המתאמנת בוחרת בכל פעם עם מה ביצעה, ומה שבחרה בפעם הקודמת כבר מסומן. הציוד הראשון שנבחר הוא ברירת המחדל.
        </p>
      </div>
      {/* Levels are kg thresholds - meaningless for reps or bands */}
      {weighted && (
        <BenchmarkCurveSync exerciseId={exercise.id} pointCount={pointCount} agePointCount={agePointCount} />
      )}
      <ExerciseForm
        key={String(weighted)}
        showBenchmarks={weighted}
        initialData={{
          id: exercise.id,
          name: exercise.name,
          notes: exercise.notes,
          youtubeUrl: exercise.youtubeUrl,
          benchmarks: exercise.benchmarks.map((b) => ({
            label: b.label,
            minWeight: b.minWeight,
            levelOrder: b.levelOrder,
          })),
        }}
      />
    </div>
  )
}
