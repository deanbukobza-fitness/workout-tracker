import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { createTestToken } from '@/lib/qr-access'
import QrSvg from '@/components/kiosk/QrSvg'

const VALID_MINUTES = 60

// Try the phone (QR) flow outside a class. Admin only - guarded by the admin
// layout. A fresh code is made on every page load.
export default function TestQrPage() {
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

      <div className="flex justify-center rounded-2xl border border-border bg-card p-6">
        <QrSvg path={`/q/${createTestToken(VALID_MINUTES)}`} className="h-64 w-64" />
      </div>

      <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pr-5">
        <li>הקוד תקף ל-{VALID_MINUTES} דקות. רענון הדף יוצר קוד חדש.</li>
        <li>
          אחרי הסריקה מקלידים מספר טלפון של מתאמנת. בבדיקה כל מתאמנת עם המספר הזה נכנסת, גם בלי
          הרשמה לשיעור. בשיעור אמיתי רק מי שרשומה.
        </li>
        <li>
          הטלפון יזכור את המתאמנת. אפשר להחליף דרך &quot;זו לא את? החליפי משתמשת&quot;.
        </li>
        <li>כדאי לבדוק על מתאמנת בשם &quot;בדיקה&quot; ולהסתיר אותה אחר כך, כדי לא ליצור שיא מזויף.</li>
      </ul>
    </div>
  )
}
