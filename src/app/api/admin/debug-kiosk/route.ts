import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import { boostFetch, jerusalemNow, isCancelledStatus, type BoostClass } from '@/lib/boostapp'

// Temporary diagnostic: shows exactly what BoostApp returns for today's
// classes and how the kiosk's live-class / roster logic interprets it.
// Read-only. Remove once the kiosk roster is confirmed working.
export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session || (session.user.role !== 'ADMIN' && session.user.role !== 'KIOSK')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const now = jerusalemNow()
  const date = req.nextUrl.searchParams.get('date') || now.date
  const strengthNames = (process.env.BOOSTAPP_STRENGTH_CLASS_NAMES || 'כוח')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  try {
    const raw = await boostFetch<Record<string, unknown>>(`/api/classes?from=${date}&to=${date}`)
    const days = (raw.days ?? []) as { classes: unknown[] }[]
    const items = days.flatMap((d) => d.classes ?? [])
    const classes = items.map((c) => {
      const obj = c as Record<string, unknown>
      return (obj.class ?? obj) as BoostClass
    })

    const summary = classes.map((c) => ({
      id: c.id,
      name: c.name,
      section: c.section?.name ?? null,
      startTime: c.startTime,
      endTime: c.endTime,
      isCancelled: c.isCancelled ?? null,
      matchesStrength: strengthNames.some((n) => c.section?.name?.includes(n)),
      isLiveByStringCompare: c.startTime <= now.time && now.time <= c.endTime,
    }))

    // The class happening now first - it's the one being asked about
    const toInspect = summary
      .filter((c) => c.matchesStrength || c.isLiveByStringCompare)
      .sort((a, b) => Number(b.isLiveByStringCompare) - Number(a.isLiveByStringCompare))
      .slice(0, 4)
    const rosters = []
    for (const c of toInspect) {
      try {
        const detail = await boostFetch<Record<string, unknown>>(`/api/classes/${c.id}`)
        const participants = (detail.participants ?? []) as {
          name: string
          phone: string | null
          customerId: number
          statusId: number
          status: string
        }[]
        const kept = participants.filter((p) => !isCancelledStatus(p.statusId))
        const matched = await prisma.user.findMany({
          where: {
            role: 'ATHLETE',
            OR: [
              { boostCustomerId: { in: kept.map((p) => p.customerId) } },
              {
                phone: {
                  in: kept.map((p) => (p.phone ? normalizePhone(p.phone) : null)).filter((x): x is string => !!x),
                },
              },
            ],
          },
          select: { name: true, isActive: true },
        })
        rosters.push({
          classId: c.id,
          detailTopLevelKeys: Object.keys(detail),
          participantCount: participants.length,
          keptAfterCancelFilter: kept.length,
          statuses: participants.map((p) => `${p.statusId}:${p.status}`),
          matchedAthletes: matched.length,
          matchedHidden: matched.filter((m) => !m.isActive).length,
          unmatchedNames: kept
            .filter((p) => !matched.some((m) => m.name === p.name))
            .map((p) => p.name)
            .slice(0, 15),
        })
      } catch (err) {
        rosters.push({ classId: c.id, error: (err as Error).message })
      }
    }

    return NextResponse.json({
      jerusalemNow: now,
      dateQueried: date,
      strengthFilter: strengthNames,
      rawFirstClassItem: items[0] ?? null,
      classes: summary,
      rosters,
    })
  } catch (err) {
    return NextResponse.json({ jerusalemNow: now, error: (err as Error).message }, { status: 502 })
  }
}
