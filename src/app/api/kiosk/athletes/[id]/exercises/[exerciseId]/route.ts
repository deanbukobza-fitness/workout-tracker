import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { findLoggerAthlete, loadLoggerData } from '@/lib/logger-data'

type Params = { params: Promise<{ id: string; exerciseId: string }> }

// The logger's data for one exercise - for one picked from the kiosk's
// search, which isn't loaded ahead like today's workout
export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, exerciseId } = await params
  const athlete = await findLoggerAthlete(id)
  if (!athlete) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const data = await loadLoggerData(athlete, exerciseId)
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}
