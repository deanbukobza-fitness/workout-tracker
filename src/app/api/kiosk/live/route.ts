import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getLiveClasses } from '@/lib/boostapp'

// Polled by the kiosk every minute: which strength class is live now (so the
// kiosk can refresh its name list and QR code when the class changes). While
// a class is live it also touches the database, which keeps the free-plan
// database from going to sleep between stations - outside classes it doesn't,
// so the database can sleep and the free quota isn't spent.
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
  }
  return NextResponse.json({ classIds })
}
