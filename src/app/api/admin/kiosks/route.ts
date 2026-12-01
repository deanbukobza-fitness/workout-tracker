import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { generatePassword } from '@/lib/generate-password'

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const name = String(body.name || '').trim()
  const email = String(body.email || '')
    .trim()
    .toLowerCase()

  if (!name || !email) {
    return NextResponse.json({ error: 'יש למלא שם ומייל' }, { status: 400 })
  }

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: 'כתובת המייל כבר רשומה במערכת' }, { status: 400 })
  }

  const newPassword = generatePassword()
  const passwordHash = await bcrypt.hash(newPassword, 12)
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: 'KIOSK' },
    select: { id: true },
  })

  return NextResponse.json({ id: user.id, password: newPassword })
}
