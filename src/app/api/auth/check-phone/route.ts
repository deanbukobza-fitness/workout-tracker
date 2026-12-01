import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'

// Public, pre-login lookup used by /register to shorten the form for a
// phone that matches a bulk-imported BoostApp customer (see
// src/lib/import-boost-customers.ts) - a real row with no email/password
// yet, waiting to be claimed.
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('phone') || ''
  const phone = normalizePhone(raw)
  if (!phone) return NextResponse.json({ status: 'invalid' })

  const user = await prisma.user.findFirst({ where: { phone }, select: { name: true, passwordHash: true } })
  if (!user) return NextResponse.json({ status: 'new' })
  if (!user.passwordHash) return NextResponse.json({ status: 'pending', name: user.name })
  return NextResponse.json({ status: 'registered' })
}
