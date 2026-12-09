import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/date-utils'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import { ListChecks, Search } from 'lucide-react'
import ResetPasswordButton from './ResetPasswordButton'
import EditPhoneButton from './EditPhoneButton'
import EditNameButton from './EditNameButton'
import ToggleAthleteActiveButton from './ToggleAthleteActiveButton'
import AddAthleteButton from './AddAthleteButton'
import SyncBoostButton from './SyncBoostButton'
import ImportBoostCustomersButton from './ImportBoostCustomersButton'

export default async function AdminAthletesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>
}) {
  const { status, q: rawQuery } = await searchParams
  const showHidden = status === 'hidden'
  const q = rawQuery?.trim() ?? ''
  const tabHref = (hidden: boolean) => {
    const params = new URLSearchParams()
    if (hidden) params.set('status', 'hidden')
    if (q) params.set('q', q)
    const qs = params.toString()
    return qs ? `/admin/athletes?${qs}` : '/admin/athletes'
  }

  const now = new Date()
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const [athletes, activeCount, hiddenCount, syncStatuses] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: 'ATHLETE',
        isActive: !showHidden,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        isActive: true,
        createdAt: true,
        boostCustomerId: true,
        boostSubscriptionActive: true,
        boostSubscriptionCheckedAt: true,
        workoutSessions: {
          orderBy: { loggedAt: 'desc' },
          take: 1,
          select: { loggedAt: true },
        },
        _count: { select: { workoutSessions: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.user.count({ where: { role: 'ATHLETE', isActive: true } }),
    prisma.user.count({ where: { role: 'ATHLETE', isActive: false } }),
    prisma.syncStatus.findMany(),
  ])

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">מתאמנות ({athletes.length})</h1>
        <AddAthleteButton />
      </div>

      <ImportBoostCustomersButton
        statuses={syncStatuses.map((s) => ({ ...s, lastRunAt: s.lastRunAt.toISOString() }))}
      />
      <SyncBoostButton />

      <div className="flex gap-2 border-b border-border">
        <Link
          href={tabHref(false)}
          className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
            !showHidden
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          פעילות ({activeCount})
        </Link>
        <Link
          href={tabHref(true)}
          className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
            showHidden
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          מוסתרות ({hiddenCount})
        </Link>
      </div>

      <form action="/admin/athletes" className="flex items-center gap-2">
        {showHidden && <input type="hidden" name="status" value="hidden" />}
        <div className="relative flex-1 max-w-sm">
          <Search
            size={16}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="חיפוש לפי שם או טלפון..."
            className="h-10 w-full rounded-lg border border-input bg-card pr-9 pl-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <button
          type="submit"
          className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          חיפוש
        </button>
        {q && (
          <Link
            href={showHidden ? '/admin/athletes?status=hidden' : '/admin/athletes'}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            נקה
          </Link>
        )}
      </form>

      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="text-start p-3 font-medium">שם</th>
              <th className="text-start p-3 font-medium hidden md:table-cell">מייל</th>
              <th className="text-center p-3 font-medium">אימונים</th>
              <th className="text-start p-3 font-medium">אימון אחרון</th>
              <th className="text-center p-3 font-medium">סטטוס</th>
              <th className="text-center p-3 font-medium">מנוי</th>
              <th className="text-center p-3 font-medium">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {athletes.map((a) => {
              const last = a.workoutSessions[0]?.loggedAt
              let activityStatus: 'active' | 'inactive' | 'new' = 'new'
              if (last) {
                activityStatus = last >= fourteenDaysAgo ? 'active' : 'inactive'
              }

              let subscriptionBadge
              if (!a.phone) {
                subscriptionBadge = (
                  <Badge className="bg-muted text-muted-foreground border-transparent">אין טלפון</Badge>
                )
              } else if (!a.boostSubscriptionCheckedAt) {
                subscriptionBadge = (
                  <Badge className="bg-muted text-muted-foreground border-transparent">טרם נבדק</Badge>
                )
              } else if (!a.boostCustomerId) {
                subscriptionBadge = (
                  <Badge className="bg-warning-soft text-warning border-transparent">לא נמצאה ב-Boost</Badge>
                )
              } else if (a.boostSubscriptionActive) {
                subscriptionBadge = (
                  <Badge className="bg-success-soft text-success border-transparent">מנוי פעיל</Badge>
                )
              } else {
                subscriptionBadge = (
                  <Badge className="bg-destructive-soft text-destructive border-transparent">אין מנוי פעיל</Badge>
                )
              }

              return (
                <tr key={a.id} className="hover:bg-muted/50">
                  <td className="p-3 font-medium">{a.name}</td>
                  <td className="p-3 text-muted-foreground hidden md:table-cell">
                    {a.passwordHash ? (
                      a.email
                    ) : (
                      <Badge className="bg-secondary text-secondary-foreground border-transparent">
                        ממתינה להשלמת הרשמה
                      </Badge>
                    )}
                  </td>
                  <td className="p-3 text-center">{a._count.workoutSessions}</td>
                  <td className="p-3 text-muted-foreground">
                    {last ? formatDate(last) : 'ללא אימונים'}
                  </td>
                  <td className="p-3 text-center">
                    {activityStatus === 'active' && (
                      <Badge className="bg-success-soft text-success border-transparent">פעילה</Badge>
                    )}
                    {activityStatus === 'inactive' && (
                      <Badge className="bg-destructive-soft text-destructive border-transparent">לא פעילה</Badge>
                    )}
                    {activityStatus === 'new' && (
                      <Badge className="bg-secondary text-secondary-foreground border-transparent">חדשה</Badge>
                    )}
                  </td>
                  <td className="p-3 text-center">{subscriptionBadge}</td>
                  <td className="p-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Link
                        href={`/admin/athletes/${a.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-secondary"
                        title="הביצועים של המתאמנת"
                      >
                        <ListChecks size={14} />
                        ביצועים
                      </Link>
                      <EditNameButton athleteId={a.id} currentName={a.name} />
                      <EditPhoneButton athleteId={a.id} currentPhone={a.phone} />
                      {a.passwordHash && (
                        <ResetPasswordButton athleteId={a.id} athleteName={a.name} />
                      )}
                      <ToggleAthleteActiveButton
                        athleteId={a.id}
                        athleteName={a.name}
                        isActive={a.isActive}
                      />
                    </div>
                  </td>
                </tr>
              )
            })}
            {athletes.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  {q
                    ? `לא נמצאו מתאמנות עבור "${q}"`
                    : showHidden
                      ? 'אין מתאמנות מוסתרות'
                      : 'אין מתאמנות פעילות'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
