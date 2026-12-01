import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { generatePassword } from '@/lib/generate-password'
import { normalizePhone } from '@/lib/phone-utils'

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const name = String(body.name || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const rawPhone = String(body.phone || '').trim()

  if (!name || !email) {
    return NextResponse.json({ error: 'יש למלא שם ומייל' }, { status: 400 })
  }
  const phone = rawPhone ? normalizePhone(rawPhone) : null
  if (rawPhone && !phone) {
    return NextResponse.json({ error: 'מספר טלפון לא תקין' }, { status: 400 })
  }

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: 'כתובת המייל כבר רשומה במערכת' }, { status: 400 })
  }

  const newPassword = generatePassword()
  const passwordHash = await bcrypt.hash(newPassword, 12)
  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash, role: 'ATHLETE' },
    select: { id: true },
  })

  return NextResponse.json({ id: user.id, password: newPassword })
}
