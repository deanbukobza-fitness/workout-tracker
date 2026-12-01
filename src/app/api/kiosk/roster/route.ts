import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getLiveClassRoster } from '@/lib/kiosk-roster'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session || (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const classId = Number(req.nextUrl.searchParams.get('classId'))
  if (!classId) {
    return NextResponse.json({ error: 'classId is required' }, { status: 400 })
  }

  try {
    const roster = await getLiveClassRoster(classId)
    return NextResponse.json({ athleteIds: Array.from(roster) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
