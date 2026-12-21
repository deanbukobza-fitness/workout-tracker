import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { createAthleteTestToken, createTestToken } from '@/lib/qr-access'
import { prisma } from '@/lib/prisma'
import { normalizePhone } from '@/lib/phone-utils'
import { findOrBringInByPhone } from '@/lib/studio-access'
import QrSvg from '@/components/kiosk/QrSvg'

const VALID_MINUTES = 60

type Props = { searchParams: Promise<{ phone?: string }> }

// Try the phone (QR) flow outside a class. Admin only - guarded by the admin
// layout. A fresh code is made on every page load. With a phone number, the
// code opens that athlete's workout directly (no phone-number step).
export default async function TestQrPage({ searchParams }: Props) {
  const { phone: rawPhone = '' } = await searchParams
  const phone = rawPhone ? normalizePhone(rawPhone) : null
  let athlete: { id: string; name: string } | null = null
  let lookupFailed = false
  if (phone) {
    try {
      const id = await findOrBringInByPhone(phone)
      athlete = id ? await prisma.user.findUnique({ where: { id }, select: { id: true, name: true } }) : null
    } catch {
      lookupFailed = true
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Link
        href="/admin/kiosks"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronRight size={16} />
        חזרה לקיוסקים
      </Link>

      <div>
        <h1 className="text-2xl font-bold">קוד QR לבדיקה</h1>
        <p className="text-muted-foreground mt-1">
          סרוק עם המצלמה של הטלפון כדי לנסות את ההזנה מהטלפון גם כשאין שיעור.
        </p>
      </div>

      <form className="flex gap-2" action="/admin/kiosks/test-qr">
        <input
          name="phone"
          type="tel"
          defaultValue={rawPhone}
          placeholder="פתיחה למספר טלפון (לא חובה)"
          dir="ltr"
          className="h-10 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary"
        />
        <button type="submit" className="rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
          פתיחה
        </button>
        {rawPhone && (
          <Link href="/admin/kiosks/test-qr" className="flex items-center px-2 text-sm text-muted-foreground hover:text-foreground">
            ניקוי
          </Link>
        )}
      </form>

      {rawPhone && !athlete ? (
        <p className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">
          {lookupFailed
            ? 'לא הצלחתי לבדוק את המספר מול בוסט כרגע, נסה שוב'
            : 'המספר לא נמצא - לא אצלנו ולא בבוסט (כלקוחה או כמתעניינת)'}
        </p>
      ) : (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center">
          {athlete && (
            <p className="font-medium">
              הקוד פותח את האימון של {athlete.name} ל-{VALID_MINUTES} דקות, ישר בסריקה
            </p>
          )}
          <div className="flex justify-center">
            <QrSvg
              path={
                athlete
                  ? `/q/test/${createAthleteTestToken(athlete.id, VALID_MINUTES)}`
                  : `/q/${createTestToken(VALID_MINUTES)}`
              }
              className="h-64 w-64"
            />
          </div>
        </div>
      )}

      <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pr-5">
        <li>הקוד תקף ל-{VALID_MINUTES} דקות. רענון הדף יוצר קוד חדש.</li>
        <li>
          עם מספר טלפון: הסריקה נכנסת ישר לאימון של המתאמנת עם המספר הזה. בלי מספר: אחרי הסריקה
          מקלידים מספר טלפון. בבדיקה כל מתאמנת נכנסת, גם בלי הרשמה לשיעור; בשיעור אמיתי רק מי שרשומה.
        </li>
        <li>
          הטלפון יזכור את המתאמנת. אפשר להחליף דרך &quot;זו לא את? החליפי משתמשת&quot;.
        </li>
        <li>כדאי לבדוק על מתאמנת בשם &quot;בדיקה&quot; ולהסתיר אותה אחר כך, כדי לא ליצור שיא מזויף.</li>
      </ul>
    </div>
  )
}
