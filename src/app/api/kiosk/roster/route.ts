import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getLiveClassRoster } from '@/lib/kiosk-roster'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session || (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const classIds = (req.nextUrl.searchParams.get('classIds') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 5)
  if (classIds.length === 0) {
    return NextResponse.json({ error: 'classIds is required' }, { status: 400 })
  }

  try {
    const rosters = await Promise.all(classIds.map((id) => getLiveClassRoster(id)))
    const athleteIds = new Set(rosters.flatMap((r) => Array.from(r)))
    return NextResponse.json({ athleteIds: Array.from(athleteIds) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
