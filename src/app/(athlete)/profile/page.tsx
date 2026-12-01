import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/date-utils'
import { Trophy, Dumbbell, Calendar } from 'lucide-react'
import BodyweightForm from '@/components/profile/BodyweightForm'
import BirthDateForm from '@/components/profile/BirthDateForm'
import PhoneForm from '@/components/profile/PhoneForm'

export default async function ProfilePage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const [sessionCount, prCount, lastSession, me] = await Promise.all([
    prisma.workoutSession.count({ where: { userId: session.user.id } }),
    prisma.workoutSession.count({ where: { userId: session.user.id, isVolumePR: true } }),
    prisma.workoutSession.findFirst({
      where: { userId: session.user.id },
      orderBy: { loggedAt: 'desc' },
      select: { loggedAt: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { bodyweightKg: true, birthDate: true, phone: true },
    }),
  ])

  return (
    <div className="px-5 pt-8 pb-6 space-y-6 max-w-xl mx-auto">
      <div className="text-center">
        <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center text-primary text-3xl font-light mx-auto mb-3">
          {session.user.name.charAt(0)}
        </div>
        <h1 className="text-xl font-semibold">{session.user.name}</h1>
        <p className="text-muted-foreground text-sm">{session.user.email}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3 text-center">
            <Dumbbell size={18} strokeWidth={1.5} className="mx-auto mb-1.5 text-primary" />
            <div className="text-2xl font-semibold tabular-nums">{sessionCount}</div>
            <div className="text-xs text-muted-foreground">אימונים</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Trophy size={18} strokeWidth={1.5} className="mx-auto mb-1.5 text-primary" />
            <div className="text-2xl font-semibold tabular-nums">{prCount}</div>
            <div className="text-xs text-muted-foreground">שיאים</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Calendar size={18} strokeWidth={1.5} className="mx-auto mb-1.5 text-primary" />
            <div className="text-sm font-semibold">
              {lastSession ? formatDate(lastSession.loggedAt) : '—'}
            </div>
            <div className="text-xs text-muted-foreground">אימון אחרון</div>
          </CardContent>
        </Card>
      </div>

      <BodyweightForm initialBodyweightKg={me?.bodyweightKg ?? null} />
      <BirthDateForm
        initialBirthDate={me?.birthDate ? me.birthDate.toISOString().slice(0, 10) : null}
      />
      <PhoneForm initialPhone={me?.phone ?? null} />

      {/* Sign out */}
      <form
        action={async () => {
          'use server'
          const { cookies } = await import('next/headers')
          const { redirect } = await import('next/navigation')
          const cookieJar = await cookies()
          const isProduction = process.env.NODE_ENV === 'production'
          const cookieName = isProduction ? '__Secure-authjs.session-token' : 'authjs.session-token'
          cookieJar.delete(cookieName)
          redirect('/login')
        }}
      >
        <Button variant="outline" className="w-full" type="submit">
          התנתקות
        </Button>
      </form>
    </div>
  )
}
