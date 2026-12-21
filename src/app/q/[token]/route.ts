import { NextRequest, NextResponse } from 'next/server'
import { QR_ACCESS_COOKIE, qrCookieOptions, readClassToken } from '@/lib/qr-access'

type Params = { params: Promise<{ token: string }> }

// A code carrying a pass: the admin's test code (works outside classes), or
// an older kiosk code. The pass is stored; from there it's the same entrance
// as the printed code.
export async function GET(req: NextRequest, { params }: Params) {
  const { token } = await params
  const res = NextResponse.redirect(new URL('/q/studio', req.url))
  const access = readClassToken(token)
  if (access) {
    res.cookies.set(QR_ACCESS_COOKIE, token, qrCookieOptions((access.expiresAt - Date.now()) / 1000))
  }
  return res
}
