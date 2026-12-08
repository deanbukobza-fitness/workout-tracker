import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getLiveClassRoster } from '@/lib/kiosk-roster'
import { getQrAccess } from '@/lib/qr-access'

export async function GET(req: NextRequest) {
  const session = await getSession()
  const isKiosk = session?.user.role === 'KIOSK' || session?.user.role === 'ADMIN'
  const qr = isKiosk ? null : await getQrAccess()
  if (!isKiosk && !qr) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const classId = Number(req.nextUrl.searchParams.get('classId'))
  if (!classId) {
    return NextResponse.json({ error: 'classId is required' }, { status: 400 })
  }
  // A phone only sees the roster of the class its code was issued for
  if (qr && !qr.classIds.includes(classId)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const roster = await getLiveClassRoster(classId)
    return NextResponse.json({ athleteIds: Array.from(roster) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
