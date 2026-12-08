import { NextRequest, NextResponse } from 'next/server'
import {
  QR_ACCESS_COOKIE,
  getRememberedAthleteId,
  qrCookieOptions,
  readClassToken,
} from '@/lib/qr-access'

type Params = { params: Promise<{ token: string }> }

// Where the kiosk's QR code points. A valid code is stored on the phone for
// the rest of the class; a phone that already knows who she is goes straight
// to today's exercises, otherwise she picks her name once.
export async function GET(req: NextRequest, { params }: Params) {
  const { token } = await params
  const access = readClassToken(token)
  if (!access) return NextResponse.redirect(new URL('/q/expired', req.url))

  const athleteId = await getRememberedAthleteId()
  const res = NextResponse.redirect(new URL(athleteId ? '/q/me' : '/q/pick', req.url))
  res.cookies.set(QR_ACCESS_COOKIE, token, qrCookieOptions((access.expiresAt - Date.now()) / 1000))
  return res
}
