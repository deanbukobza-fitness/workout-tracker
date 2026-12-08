import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { runBoostPeopleSync } from '@/lib/sync-boost-people'

export const maxDuration = 300

// The admin's "סנכרון מתאמנות מבוסט": { dryRun: true } previews what would
// change, without writing anything; then the real run.
export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json().catch(() => ({}))
  try {
    const result = await runBoostPeopleSync({ dryRun: body?.dryRun === true })
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
