import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { kindOf, normalizeEquipmentList } from '@/lib/equipment'

type Params = { params: Promise<{ id: string }> }

// Sets what an exercise can be performed with (an empty list = not
// assigned), whether its bands assist rather than resist, and whether its
// weighted options share one record by total load
export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  if (!Array.isArray(body.equipment)) {
    return NextResponse.json({ error: 'Invalid equipment' }, { status: 400 })
  }
  const equipment = normalizeEquipmentList(body.equipment)
  const weightedCount = equipment.filter((e) => kindOf(e) === 'WEIGHT').length

  const exercise = await prisma.exercise.update({
    where: { id },
    data: {
      equipment,
      bandAssists: equipment.includes('BAND') && body.bandAssists === true,
      compareByTotal: weightedCount > 1 && body.compareByTotal === true,
    },
    select: { id: true, equipment: true, bandAssists: true, compareByTotal: true },
  })
  return NextResponse.json(exercise)
}
