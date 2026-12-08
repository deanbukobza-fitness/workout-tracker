import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

type Params = { params: Promise<{ id: string }> }

// Deletes every workout an athlete has logged (their sets go with them) -
// for clearing test entries or a mistaken history. Admin only.
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const athlete = await prisma.user.findUnique({ where: { id }, select: { role: true } })
  if (!athlete || athlete.role !== 'ATHLETE') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const { count } = await prisma.workoutSession.deleteMany({ where: { userId: id } })
  return NextResponse.json({ deleted: count })
}
