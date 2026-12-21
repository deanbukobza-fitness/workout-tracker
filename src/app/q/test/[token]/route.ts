import { NextRequest, NextResponse } from 'next/server'
import {
  QR_ACCESS_COOKIE,
  QR_ATHLETE_COOKIE,
  QR_ATHLETE_MAX_AGE_SECONDS,
  createTestToken,
  qrCookieOptions,
  readAthleteTestToken,
  sealAthleteId,
} from '@/lib/qr-access'

type Params = { params: Promise<{ token: string }> }

// The admin's test code for a specific athlete: one scan remembers her and
// gives a test pass until the code expires - straight to her workout, no
// phone-number step
export async function GET(req: NextRequest, { params }: Params) {
  const { token } = await params
  const test = readAthleteTestToken(token)
  if (!test) return NextResponse.redirect(new URL('/q/studio', req.url))

  const seconds = (test.expiresAt - Date.now()) / 1000
  const res = NextResponse.redirect(new URL('/q/me', req.url))
  res.cookies.set(QR_ATHLETE_COOKIE, sealAthleteId(test.athleteId), qrCookieOptions(QR_ATHLETE_MAX_AGE_SECONDS))
  res.cookies.set(QR_ACCESS_COOKIE, createTestToken(Math.ceil(seconds / 60)), qrCookieOptions(seconds))
  return res
}
