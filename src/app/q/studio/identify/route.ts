import { NextRequest, NextResponse } from 'next/server'
import {
  QR_ACCESS_COOKIE,
  QR_ATHLETE_COOKIE,
  QR_ATHLETE_MAX_AGE_SECONDS,
  getQrAccess,
  qrCookieOptions,
  readClassToken,
  sealAthleteId,
} from '@/lib/qr-access'
import { identifyByPhone, passFor } from '@/lib/studio-access'

// The phone-number form (/q/studio/phone) posts here. Found and booked: the
// phone remembers her and gets a pass for the class. Otherwise back to the
// form with one generic message - it doesn't tell who is booked.
export async function POST(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url), 303)
  const form = await req.formData()
  const phone = String(form.get('phone') ?? '')

  // The admin's test code: a pass with no class - anyone with that number
  const access = await getQrAccess()
  const testMode = !!access && access.classIds.length === 0

  let found
  try {
    found = await identifyByPhone(phone, testMode)
  } catch {
    return to('/q/studio/phone?error=unavailable')
  }
  if (!found) return to(`/q/studio/phone?error=${testMode ? 'test-not-found' : 'not-found'}`)

  const res = to('/q/me')
  res.cookies.set(QR_ATHLETE_COOKIE, sealAthleteId(found.athleteId), qrCookieOptions(QR_ATHLETE_MAX_AGE_SECONDS))
  if (!testMode) {
    const pass = passFor(found.classes)
    res.cookies.set(QR_ACCESS_COOKIE, pass, qrCookieOptions((readClassToken(pass)!.expiresAt - Date.now()) / 1000))
  }
  return res
}
