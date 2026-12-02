import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { isEquipment } from '@/lib/equipment'

type Params = { params: Promise<{ id: string }> }

// Sets what an exercise is performed with (null = not assigned), and for
// band exercises whether the band helps rather than resists
export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  if (body.equipment !== null && !isEquipment(body.equipment)) {
    return NextResponse.json({ error: 'Invalid equipment' }, { status: 400 })
  }

  const exercise = await prisma.exercise.update({
    where: { id },
    data: {
      equipment: body.equipment,
      bandAssists: body.equipment === 'BAND' && body.bandAssists === true,
    },
    select: { id: true, equipment: true, bandAssists: true },
  })
  return NextResponse.json(exercise)
}
