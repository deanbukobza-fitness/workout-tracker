import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getSession()
  const isKiosk = session?.user.role === 'KIOSK' || session?.user.role === 'ADMIN'
  // Kiosk only - phones identify by phone number, they never list names
  if (!isKiosk) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const athletes = await prisma.user.findMany({
    where: { role: 'ATHLETE', isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(athletes)
}
