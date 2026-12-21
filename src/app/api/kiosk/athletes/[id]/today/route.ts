import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getTodaysExerciseList } from '@/lib/key-exercises'
import { findLoggerAthlete, loadLoggerData } from '@/lib/logger-data'

type Params = { params: Promise<{ id: string }> }

// Everything the kiosk needs to open the logger for an athlete, for each
// exercise of today's workout (or the month exercises) - fetched the moment
// she taps her name, so it's ready by the time she picks the exercise
export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const athlete = await findLoggerAthlete(id)
  if (!athlete) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const list = await getTodaysExerciseList()
  const loaded = await Promise.all(list.map(({ exercise }) => loadLoggerData(athlete, exercise.id)))
  return NextResponse.json({ exercises: loaded.filter((d) => d !== null) })
}
