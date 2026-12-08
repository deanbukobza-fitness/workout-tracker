import { NextRequest, NextResponse } from 'next/server'
import { runBoostPeopleSync } from '@/lib/sync-boost-people'
import { runBoostSync } from '@/lib/sync-boost-subscriptions'

export const maxDuration = 300

// Nightly BoostApp refresh, same shared-secret auth as the key-exercise
// cron route: first who exists and who is shown (every active customer and
// open lead - see runBoostPeopleSync), then the subscription label, with
// whatever time is left.
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET
  const auth = req.headers.get('authorization')
  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const started = Date.now()
  try {
    const people = await runBoostPeopleSync()
    const timeLimitMs = Math.max(0, 270_000 - (Date.now() - started))
    const subscriptions = await runBoostSync({ timeLimitMs })
    return NextResponse.json({ people, subscriptions })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
