import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getQrAccess } from '@/lib/qr-access'
import { todayDateOnly } from '@/lib/date-utils'

// Starts a workout. The loggers call this when the first set is saved - not
// when the exercise screen opens - so opening a screen and leaving never
// leaves an empty workout behind.
export async function POST(req: NextRequest) {
  const session = await getSession()
  const body = await req.json()
  const { exerciseId, athleteId, resumeToday } = body as {
    exerciseId?: string
    athleteId?: string
    resumeToday?: boolean
  }
  if (!exerciseId) return NextResponse.json({ error: 'exerciseId is required' }, { status: 400 })

  let userId: string
  let source: 'SELF' | 'KIOSK' | 'QR'
  if (session) {
    userId = session.user.id
    source = 'SELF'
    if (athleteId && athleteId !== session.user.id) {
      if (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      userId = athleteId
      source = 'KIOSK'
    }
  } else {
    // A phone that scanned the studio's QR code - only for the athlete it remembers
    const qrAthleteId = (await getQrAccess())?.athleteId ?? null
    if (!qrAthleteId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (athleteId !== qrAthleteId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    userId = qrAthleteId
    source = 'QR'
  }

  if (userId !== session?.user.id) {
    const athlete = await prisma.user.findUnique({ where: { id: userId } })
    if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) {
      return NextResponse.json({ error: 'Invalid athlete' }, { status: 400 })
    }
  }

  // Key exercises have one workout per day: if another device (or a double
  // tap) already started today's, carry on with it instead of a duplicate
  if (resumeToday) {
    const existing = await prisma.workoutSession.findFirst({
      where: { userId, exerciseId, loggedAt: { gte: todayDateOnly() } },
      orderBy: { loggedAt: 'desc' },
    })
    if (existing) return NextResponse.json(existing, { status: 200 })
  }

  const workoutSession = await prisma.workoutSession.create({
    data: { userId, exerciseId, source },
  })

  return NextResponse.json(workoutSession, { status: 201 })
}
