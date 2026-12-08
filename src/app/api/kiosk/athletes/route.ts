import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getQrAccess } from '@/lib/qr-access'

export async function GET() {
  const session = await getSession()
  const isKiosk = session?.user.role === 'KIOSK' || session?.user.role === 'ADMIN'
  // A phone that scanned the kiosk's QR code during a class sees the same list
  if (!isKiosk && !(await getQrAccess())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const athletes = await prisma.user.findMany({
    where: { role: 'ATHLETE', isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(athletes)
}
