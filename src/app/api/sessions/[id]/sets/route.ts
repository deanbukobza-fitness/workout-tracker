import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { isNewVolumePR, isNewRepMaxPR } from '@/lib/calculations'
import {
  isValidWeight,
  kindOf,
  kindOfSet,
  normalizeBands,
  setScore,
  setVolume,
  type SetPerformance,
} from '@/lib/equipment'

type Params = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: sessionId } = await params
  const body = await req.json()

  // Verify the session belongs to the current user
  const workoutSession = await prisma.workoutSession.findUnique({
    where: { id: sessionId },
    include: { sets: true, exercise: { select: { equipment: true, bandAssists: true } } },
  })
  const isOwner = workoutSession?.userId === session.user.id
  const isKioskOrAdmin = session.user.role === 'KIOSK' || session.user.role === 'ADMIN'
  if (!workoutSession || (!isOwner && !isKioskOrAdmin)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const { equipment, bandAssists } = workoutSession.exercise
  const kind = kindOf(equipment)

  // What a set carries depends on the equipment: a weight, nothing but reps,
  // or band colors
  const reps = Number(body.reps)
  const performance: SetPerformance = {
    weight: kind === 'WEIGHT' ? Number(body.weight) : 0,
    reps,
    bands: kind === 'BAND' ? normalizeBands(body.bands) : [],
  }
  if (!Number.isInteger(reps) || reps < 1) {
    return NextResponse.json({ error: 'מספר החזרות לא תקין' }, { status: 400 })
  }
  if (kind === 'WEIGHT' && !isValidWeight(equipment, performance.weight)) {
    return NextResponse.json({ error: 'המשקל לא תקין לציוד הזה' }, { status: 400 })
  }
  if (kind === 'BAND' && performance.bands.length === 0) {
    return NextResponse.json({ error: 'צריך לבחור גומייה' }, { status: 400 })
  }

  const score = (s: SetPerformance) => setScore(equipment, bandAssists, s)
  const volume = (s: SetPerformance) => setVolume(equipment, s)

  const newSet = await prisma.workoutSet.create({
    data: {
      sessionId,
      setNumber: workoutSession.sets.length + 1,
      weight: performance.weight,
      reps: performance.reps,
      bands: performance.bands,
      volume: volume(performance),
      oneRepMax: score(performance),
    },
  })

  // Recompute session aggregates
  const allSets: SetPerformance[] = [...workoutSession.sets, performance]
  const newTotalVolume = allSets.reduce((sum, s) => sum + volume(s), 0)
  const newBestScore = Math.max(...allSets.map(score))

  // Prior sessions' best volume and best score (current session excluded) -
  // kept as two independent PR checks on purpose: a single heavy set
  // shouldn't be judged the same way as three consistently solid sets.
  // Only sets of the same kind count, so kg history logged before an
  // exercise became bodyweight/band work is never compared against reps, and
  // scores are recomputed rather than read back so a later change to the
  // band direction still compares correctly.
  const priorSets = (
    await prisma.workoutSet.findMany({
      where: {
        session: {
          userId: workoutSession.userId,
          exerciseId: workoutSession.exerciseId,
          id: { not: sessionId },
        },
      },
      select: { sessionId: true, weight: true, reps: true, bands: true },
    })
  ).filter((s) => kindOfSet(s) === kind)

  const priorBestScore = priorSets.length > 0 ? Math.max(...priorSets.map(score)) : null
  const priorVolumes = new Map<string, number>()
  for (const s of priorSets) {
    priorVolumes.set(s.sessionId, (priorVolumes.get(s.sessionId) ?? 0) + volume(s))
  }
  const priorBestVolume = priorVolumes.size > 0 ? Math.max(...priorVolumes.values()) : null

  // Total reps across mixed bands says little, so bands get no volume record
  const isVolumePR = kind !== 'BAND' && isNewVolumePR(newTotalVolume, priorBestVolume)
  const isRepMaxPR = isNewRepMaxPR(newBestScore, priorBestScore)

  const updatedSession = await prisma.workoutSession.update({
    where: { id: sessionId },
    data: {
      totalVolume: newTotalVolume,
      estimated1RM: newBestScore,
      isVolumePR,
      isRepMaxPR,
    },
  })

  return NextResponse.json({
    set: newSet,
    session: {
      id: updatedSession.id,
      totalVolume: updatedSession.totalVolume,
      estimated1RM: updatedSession.estimated1RM,
      isVolumePR,
      isRepMaxPR,
    },
  })
}
