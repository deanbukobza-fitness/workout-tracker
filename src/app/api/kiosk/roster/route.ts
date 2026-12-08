import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getLiveClassRoster } from '@/lib/kiosk-roster'
import { getQrAccess } from '@/lib/qr-access'
import { prisma } from '@/lib/prisma'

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
    // Names too: the roster may have just created (or un-hidden) an athlete
    // the list the picker loaded doesn't have yet
    const athletes = await prisma.user.findMany({
      where: { id: { in: Array.from(roster) } },
      select: { id: true, name: true },
    })
    return NextResponse.json({ athleteIds: Array.from(roster), athletes })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
