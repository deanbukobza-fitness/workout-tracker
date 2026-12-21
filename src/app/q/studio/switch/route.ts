import { NextRequest, NextResponse } from 'next/server'
import { QR_ATHLETE_COOKIE, getQrAccess, qrCookieOptions, QR_ACCESS_COOKIE } from '@/lib/qr-access'

// "זו לא את?" - forget who this phone belongs to and ask again. A class pass
// belonged to her, so it goes too; the admin's test pass stays.
export async function GET(req: NextRequest) {
  const access = await getQrAccess()
  const res = NextResponse.redirect(new URL('/q/studio/phone', req.url))
  res.cookies.set(QR_ATHLETE_COOKIE, '', qrCookieOptions(0))
  if (access && access.classIds.length > 0) res.cookies.set(QR_ACCESS_COOKIE, '', qrCookieOptions(0))
  return res
}
