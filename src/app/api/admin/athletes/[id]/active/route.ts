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

  // Restoring a hidden athlete resets her BoostApp grace clock too - without
  // this, a stale boostInactiveSince from before the restore would make the
  // next sync immediately re-hide her, defeating the manual restore.
  const user = await prisma.user.update({
    where: { id },
    data: { isActive, ...(isActive ? { boostInactiveSince: null } : {}) },
    select: { isActive: true },
  })
  return NextResponse.json(user)
}
