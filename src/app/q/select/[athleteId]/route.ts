import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  QR_ATHLETE_COOKIE,
  QR_ATHLETE_MAX_AGE_SECONDS,
  getQrAccess,
  qrCookieOptions,
  sealAthleteId,
} from '@/lib/qr-access'

type Params = { params: Promise<{ athleteId: string }> }

// "This is me": the phone remembers the athlete from now on, so the next
// scan takes her straight to today's exercises
export async function GET(req: NextRequest, { params }: Params) {
  if (!(await getQrAccess())) return NextResponse.redirect(new URL('/q/expired', req.url))

  const { athleteId } = await params
  const athlete = await prisma.user.findUnique({
    where: { id: athleteId },
    select: { role: true, isActive: true },
  })
  if (!athlete || athlete.role !== 'ATHLETE' || !athlete.isActive) {
    return NextResponse.redirect(new URL('/q/pick', req.url))
  }

  const res = NextResponse.redirect(new URL('/q/me', req.url))
  res.cookies.set(QR_ATHLETE_COOKIE, sealAthleteId(athleteId), qrCookieOptions(QR_ATHLETE_MAX_AGE_SECONDS))
  return res
}
