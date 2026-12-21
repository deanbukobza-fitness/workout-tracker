import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { isNewVolumePR, isNewRepMaxPR } from '@/lib/calculations'
import { getQrAccess } from '@/lib/qr-access'
import {
  isEquipment,
  isValidWeight,
  kindOf,
  NO_BAND,
  normalizeBands,
  recordGroup,
  setScore,
  setVolume,
  type SetPerformance,
} from '@/lib/equipment'

type Params = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: Params) {
  const session = await getSession()
  // Without a login, a phone that scanned the studio's QR code may log - but
  // only for the athlete it remembers
  const qrAthleteId = session ? null : ((await getQrAccess())?.athleteId ?? null)
  if (!session && !qrAthleteId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: sessionId } = await params
  const body = await req.json()

  // Verify the session belongs to the current user
  const workoutSession = await prisma.workoutSession.findUnique({
    where: { id: sessionId },
    include: {
      sets: true,
      exercise: { select: { equipment: true, bandAssists: true, compareByTotal: true } },
    },
  })
  const isOwner = workoutSession?.userId === (session?.user.id ?? qrAthleteId)
  const isKioskOrAdmin = session?.user.role === 'KIOSK' || session?.user.role === 'ADMIN'
  if (!workoutSession || (!isOwner && !isKioskOrAdmin)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const exercise = workoutSession.exercise

  // The equipment this set was done with: one of the exercise's options (the
  // first when none is given), or none at all for an unassigned exercise
  const equipment = exercise.equipment.length === 0 ? null : (body.equipment ?? exercise.equipment[0])
  if (equipment !== null && !(isEquipment(equipment) && exercise.equipment.includes(equipment))) {
    return NextResponse.json({ error: 'הציוד לא מתאים לתרגיל הזה' }, { status: 400 })
  }
  const kind = kindOf(equipment)

  // What a set carries depends on the equipment: a weight, nothing but reps,
  // or band colors
  const reps = Number(body.reps)
  // Several identical sets in one go - "3 sets at this weight" is the common
  // case on the kiosk, where there's little time between stations
  const count = Number(body.count ?? 1)
  if (!Number.isInteger(count) || count < 1 || count > 3) {
    return NextResponse.json({ error: 'מספר הסטים לא תקין' }, { status: 400 })
  }
  const bands = kind === 'BAND' ? normalizeBands(body.bands) : []
  const performance: SetPerformance = {
    weight: kind === 'WEIGHT' ? Number(body.weight) : 0,
    reps,
    bands,
    equipment,
  }
  if (!Number.isInteger(reps) || reps < 1) {
    return NextResponse.json({ error: 'מספר החזרות לא תקין' }, { status: 400 })
  }
  if (kind === 'WEIGHT' && !isValidWeight(equipment, performance.weight)) {
    return NextResponse.json({ error: 'המשקל לא תקין לציוד הזה' }, { status: 400 })
  }
  // "No band" only exists where bands assist - it's the hardest level there
  if (kind === 'BAND' && (bands.length === 0 || (bands[0] === NO_BAND && !exercise.bandAssists))) {
    return NextResponse.json({ error: 'צריך לבחור גומייה' }, { status: 400 })
  }

  // Replace instead of add: a key exercise is one set - her strongest of
  // the day - so saving again (fixing a typo) replaces what was there
  const replace = body.replace === true
  const keptSets = replace ? [] : workoutSession.sets

  const score = (s: SetPerformance) => setScore(exercise, s)
  const volume = (s: SetPerformance) => setVolume(exercise, s)
  const group = recordGroup(exercise, performance)
  const inGroup = (s: SetPerformance) => recordGroup(exercise, s) === group

  const creates = Array.from({ length: count }, (_, i) =>
    prisma.workoutSet.create({
      data: {
        sessionId,
        setNumber: keptSets.length + i + 1,
        weight: performance.weight,
        reps: performance.reps,
        bands: performance.bands,
        equipment: performance.equipment,
        volume: volume(performance),
        oneRepMax: score(performance),
      },
    })
  )
  // One transaction, so a replace never leaves the session without its set
  const newSets = replace
    ? await prisma
        .$transaction([prisma.workoutSet.deleteMany({ where: { sessionId } }), ...creates])
        .then(([, ...created]) => created as Awaited<(typeof creates)[number]>[])
    : await prisma.$transaction(creates)

  const allSets: SetPerformance[] = [
    ...keptSets,
    ...Array.from({ length: count }, () => performance),
  ]
  const groupSets = allSets.filter(inGroup)

  // Prior sessions' sets in the same record group (current session excluded)
  // - so kg history never meets reps or bands, and with a separate record per
  // equipment, dumbbells never meet a bar. Scores are recomputed rather than
  // read back so a later change to the exercise's settings still compares
  // correctly.
  const priorSets = (
    await prisma.workoutSet.findMany({
      where: {
        session: {
          userId: workoutSession.userId,
          exerciseId: workoutSession.exerciseId,
          id: { not: sessionId },
        },
      },
      select: { sessionId: true, weight: true, reps: true, bands: true, equipment: true },
    })
  ).filter(inGroup)

  const priorBestScore = priorSets.length > 0 ? Math.max(...priorSets.map(score)) : null
  const priorVolumes = new Map<string, number>()
  for (const s of priorSets) {
    priorVolumes.set(s.sessionId, (priorVolumes.get(s.sessionId) ?? 0) + volume(s))
  }
  const priorBestVolume = priorVolumes.size > 0 ? Math.max(...priorVolumes.values()) : null

  // Kept as two independent PR checks on purpose: a single heavy set
  // shouldn't be judged the same way as three consistently solid sets. Total
  // reps across mixed bands says little, so bands get no volume record.
  const groupVolume = groupSets.reduce((sum, s) => sum + volume(s), 0)
  const isVolumePR = kind !== 'BAND' && isNewVolumePR(groupVolume, priorBestVolume)
  const isRepMaxPR = isNewRepMaxPR(Math.max(...groupSets.map(score)), priorBestScore)

  const updatedSession = await prisma.workoutSession.update({
    where: { id: sessionId },
    data: {
      totalVolume: allSets.reduce((sum, s) => sum + volume(s), 0),
      estimated1RM: Math.max(...allSets.map(score)),
      isVolumePR,
      isRepMaxPR,
    },
  })

  return NextResponse.json({
    // `set` is the last one saved, for callers that save one at a time
    set: newSets[newSets.length - 1],
    sets: newSets,
    session: {
      id: updatedSession.id,
      totalVolume: updatedSession.totalVolume,
      estimated1RM: updatedSession.estimated1RM,
      isVolumePR,
      isRepMaxPR,
    },
  })
}
