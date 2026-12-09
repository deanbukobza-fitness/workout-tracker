import { NextRequest, NextResponse } from 'next/server'
import { runDailySync } from '@/lib/sync-daily-exercises'

// Nightly pull of today's 2 key exercises from workout-builder (the kiosk
// also pulls them on demand when they're missing - see key-exercises.ts). Scheduled via vercel.json; authenticated by a shared secret
// (Vercel Cron requests carry it automatically) instead of an admin session.
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET
  const auth = req.headers.get('authorization')
  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const result = await runDailySync()
  return NextResponse.json(result.body, { status: result.status })
}
