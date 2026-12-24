import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { listBuilderExercises } from '@/lib/workout-builder'
import { ensureDefaultBenchmarks } from '@/lib/benchmark-levels'

// Adds an exercise from workout-builder's library (or shows a hidden one
// again), linked by its id so the daily sync recognizes it later, with the
// level placeholders. Equipment and levels are set on its edit page.
export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const body = await req.json().catch(() => ({}))
  const externalId = Number(body?.externalId)
  if (!Number.isInteger(externalId) || externalId <= 0) {
    return NextResponse.json({ error: 'תרגיל לא תקין' }, { status: 400 })
  }

  let name: string | undefined
  try {
    name = (await listBuilderExercises()).find((e) => e.id === externalId)?.name
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
  if (!name) {
    return NextResponse.json({ error: 'התרגיל לא נמצא בתוכנת הבנייה' }, { status: 404 })
  }

  const exercise = await prisma.exercise.upsert({
    where: { externalId },
    update: { isActive: true },
    create: { name, externalId, isActive: true },
  })
  await ensureDefaultBenchmarks(exercise.id)
  return NextResponse.json({ id: exercise.id })
}
