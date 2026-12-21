import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { formatDate } from '@/lib/date-utils'
import AddKioskButton from './AddKioskButton'
import ResetPasswordButton from '../athletes/ResetPasswordButton'

export default async function AdminKiosksPage() {
  const kiosks = await prisma.user.findMany({
    where: { role: 'KIOSK' },
    select: { id: true, name: true, email: true, createdAt: true },
    orderBy: { name: 'asc' },
  })

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">מכשירי קיוסק ({kiosks.length})</h1>
        <AddKioskButton />
      </div>

      <p className="text-sm text-muted-foreground">
        חשבון קיוסק מתחבר בדיוק כמו חשבון רגיל ב-/login, ומוביל אוטומטית למסך בחירת מתאמנת ב-/kiosk.
        אפשר להשאיר אותו מחובר לצמיתות על טאבלט שנשאר בסטודיו.
      </p>

      <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
        <div>
          <div className="font-medium text-sm">קוד QR לכניסה</div>
          <div className="text-xs text-muted-foreground">
            קוד קבוע להדפסה ולתלייה בכניסה: מתאמנת שרשומה לשיעור שמתקיים עכשיו מזינה ממנו את כל האימון
            מהטלפון.
          </div>
        </div>
        <Link
          href="/admin/kiosks/entrance-qr"
          className="shrink-0 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-secondary"
        >
          הצג להדפסה
        </Link>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
        <div>
          <div className="font-medium text-sm">בדיקת קוד QR</div>
          <div className="text-xs text-muted-foreground">
            הקוד בכניסה נפתח רק בזמן שיעור. כאן אפשר לנסות את ההזנה מהטלפון בכל זמן.
          </div>
        </div>
        <Link
          href="/admin/kiosks/test-qr"
          className="shrink-0 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-secondary"
        >
          הצג קוד לבדיקה
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="text-start p-3 font-medium">שם המכשיר</th>
              <th className="text-start p-3 font-medium hidden md:table-cell">מייל</th>
              <th className="text-start p-3 font-medium">נוצר בתאריך</th>
              <th className="text-center p-3 font-medium">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {kiosks.map((k) => (
              <tr key={k.id} className="hover:bg-muted/50">
                <td className="p-3 font-medium">{k.name}</td>
                <td className="p-3 text-muted-foreground hidden md:table-cell">{k.email}</td>
                <td className="p-3 text-muted-foreground">{formatDate(k.createdAt)}</td>
                <td className="p-3 text-center">
                  <ResetPasswordButton athleteId={k.id} athleteName={k.name} />
                </td>
              </tr>
            ))}
            {kiosks.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-muted-foreground">
                  עוד אין מכשירי קיוסק. הוסיפי את הראשון!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
