import { NextRequest, NextResponse } from 'next/server'
import {
  QR_ACCESS_COOKIE,
  getQrAccess,
  getRememberedAthleteId,
  qrCookieOptions,
  readClassToken,
} from '@/lib/qr-access'
import { classesBookedBy, passFor } from '@/lib/studio-access'

// Where the printed QR code at the entrance (and the kiosk's) points. A
// phone that knows who she is goes straight to her exercises - if she's
// booked into a class happening now; otherwise she enters her phone number.
export async function GET(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url))
  const athleteId = await getRememberedAthleteId()
  if (!athleteId) return to('/q/studio/phone')

  // Already holding a pass (this class, or the admin's test code)
  if (await getQrAccess()) return to('/q/me')

  let booked
  try {
    booked = await classesBookedBy(athleteId)
  } catch {
    return to('/q/studio/not-booked?error=1')
  }
  if (booked.length === 0) return to('/q/studio/not-booked')

  const pass = passFor(booked)
  const res = to('/q/me')
  res.cookies.set(
    QR_ACCESS_COOKIE,
    pass,
    qrCookieOptions((readClassToken(pass)!.expiresAt - Date.now()) / 1000)
  )
  return res
}
