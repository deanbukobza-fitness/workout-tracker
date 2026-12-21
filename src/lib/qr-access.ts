import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'

// Phone access. The printed QR code at the studio's entrance (and on the
// kiosk) points to /q/studio, which lets an athlete log from her own phone
// without an account or a password - but only while she's booked into a
// class happening now:
//
// - The first time, she enters her phone number; it has to match someone
//   booked into an open class in BoostApp. The phone then remembers her (a
//   signed athlete cookie), so from then on scanning takes her straight in.
// - Each time, the booking is checked and a pass (a signed cookie, scoped to
//   the class(es), expiring an hour after the class ends) is issued.
//
// What it allows is deliberately narrow: logging sets for the remembered
// athlete only. A test pass (admin, /admin/kiosks/test-qr) works outside
// classes, for trying it out.

export const QR_ACCESS_COOKIE = 'wt_qr'
export const QR_ATHLETE_COOKIE = 'wt_qr_athlete'
export const QR_ATHLETE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

// How long after the class ends the code still works, so she can log after
const AFTER_CLASS_MINUTES = 60

function secret(): string {
  const value = process.env.AUTH_SECRET
  if (!value) throw new Error('AUTH_SECRET is not set')
  return value
}

// HMAC over a purpose prefix, so these signatures can't be confused with any
// other use of the same secret
function sign(data: string): string {
  return createHmac('sha256', secret()).update(`wt-qr:${data}`).digest('base64url')
}

function seal(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${data}.${sign(data)}`
}

function unseal(token: string): Record<string, unknown> | null {
  const [data, mac, extra] = token.split('.')
  if (!data || !mac || extra !== undefined) return null
  const given = Buffer.from(mac)
  const expected = Buffer.from(sign(data))
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    return payload && typeof payload === 'object' ? payload : null
  } catch {
    return null
  }
}

export interface ClassAccess {
  classIds: number[]
  // Epoch ms
  expiresAt: number
}

// A pass for the class(es) open now. `minutesLeft` is how long until the
// last of them ends (negative once it's over); the pass lasts until an hour
// after that. Rounded to the minute.
export function createClassToken(classIds: number[], minutesLeft: number): string {
  const thisMinute = Math.floor(Date.now() / 60_000) * 60_000
  const expiresAt = thisMinute + Math.max(1, minutesLeft + AFTER_CLASS_MINUTES) * 60_000
  return seal({ k: 'class', c: classIds, exp: expiresAt })
}

// A token for trying the phone flow outside a class (admin only, see
// /admin/kiosks/test-qr): same shape as a class token but with no class, so
// the phone shows every athlete, and valid for a short while only
export function createTestToken(validMinutes = 30): string {
  return seal({ k: 'class', c: [], exp: Date.now() + validMinutes * 60_000 })
}

// A test code that opens a specific athlete's workout directly - the admin
// picks her by phone number (/admin/kiosks/test-qr). Scanning it remembers
// her and gives a test pass in one step.
export function createAthleteTestToken(athleteId: string, validMinutes = 60): string {
  return seal({ k: 'test-athlete', id: athleteId, exp: Date.now() + validMinutes * 60_000 })
}

export function readAthleteTestToken(token: string): { athleteId: string; expiresAt: number } | null {
  const p = unseal(token)
  if (!p || p.k !== 'test-athlete' || typeof p.id !== 'string' || typeof p.exp !== 'number') return null
  if (p.exp < Date.now()) return null
  return { athleteId: p.id, expiresAt: p.exp }
}

export function readClassToken(token: string): ClassAccess | null {
  const p = unseal(token)
  if (!p || p.k !== 'class' || typeof p.exp !== 'number' || !Array.isArray(p.c)) return null
  if (p.exp < Date.now()) return null
  return { classIds: p.c.filter((id): id is number => Number.isInteger(id)), expiresAt: p.exp }
}

export function sealAthleteId(athleteId: string): string {
  return seal({ k: 'athlete', id: athleteId })
}

function readAthleteId(value: string): string | null {
  const p = unseal(value)
  return p && p.k === 'athlete' && typeof p.id === 'string' ? p.id : null
}

export interface QrAccess extends ClassAccess {
  // The athlete this phone belongs to, once she has identified by phone number
  athleteId: string | null
}

// The athlete this phone remembers, if its cookie is genuine - independent
// of whether the current class code is still valid
export async function getRememberedAthleteId(): Promise<string | null> {
  const value = (await cookies()).get(QR_ATHLETE_COOKIE)?.value
  return value ? readAthleteId(value) : null
}

// The phone's current access, from its cookies - null when it never scanned
// a code or the code has expired
export async function getQrAccess(): Promise<QrAccess | null> {
  const token = (await cookies()).get(QR_ACCESS_COOKIE)?.value
  const access = token ? readClassToken(token) : null
  if (!access) return null
  return { ...access, athleteId: await getRememberedAthleteId() }
}

export function qrCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
  }
}
