import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const isActive = Boolean(body.isActive)

  // An admin's choice either way: a manual hide is kept by the BoostApp
  // sync (autoHidden: false - see src/lib/sync-boost-people.ts), though she
  // still shows on the kiosk while booked into a live class
  const user = await prisma.user.update({
    where: { id },
    data: { isActive, autoHidden: false, ...(isActive ? { boostInactiveSince: null } : {}) },
    select: { isActive: true },
  })
  return NextResponse.json(user)
}
