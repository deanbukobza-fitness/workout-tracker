import { NextResponse, after } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getLiveClasses } from '@/lib/boostapp'
import { maybeRunRecentSync } from '@/lib/sync-boost-people'

// Polled by the kiosk every minute: which strength class is live now (so the
// kiosk can refresh its name list and QR code when the class changes). While
// a class is live it also touches the database, which keeps the free-plan
// database from going to sleep between stations - outside classes it doesn't,
// so the database can sleep and the free quota isn't spent.
//
// During a class it also brings in anyone new in BoostApp (customers and
// leads created in the last couple of days) every ten minutes, after the
// response is sent - see maybeRunRecentSync.
export const maxDuration = 60

export async function GET() {
  const session = await getSession()
  if (!session || (session.user.role !== 'KIOSK' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let classIds: number[] = []
  try {
    classIds = (await getLiveClasses()).map((c) => c.id)
  } catch {
    return NextResponse.json({ error: 'BoostApp unavailable' }, { status: 502 })
  }

  if (classIds.length > 0) {
    await prisma.$queryRaw`SELECT 1`
    after(maybeRunRecentSync)
  }
  return NextResponse.json({ classIds })
}
