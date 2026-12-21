import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import QrSvg from '@/components/kiosk/QrSvg'
import Logo from '@/components/shared/Logo'
import PrintButton from './PrintButton'

// The fixed code for the studio's entrance - print it once and hang it up.
// It never changes: who may log is checked on every scan (booked into a
// class happening now). Admin only - guarded by the admin layout.
export default function EntranceQrPage() {
  return (
    <div className="max-w-xl mx-auto space-y-5 print:pt-12">
      {/* No page margins when printing: browsers put their date / address
          header and footer in the margins, so there's nowhere left for them */}
      <style>{'@page { margin: 0; }'}</style>
      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/admin/kiosks"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronRight size={16} />
          חזרה לקיוסקים
        </Link>
        <PrintButton />
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-8 text-center print:border-0">
        <Logo priority className="mx-auto h-auto w-48" />
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">מזינות את האימון מהטלפון</h1>
          <p className="text-lg text-muted-foreground">סורקות עם המצלמה, ונכנסות ישר לתוכנית של היום</p>
        </div>
        <div className="flex justify-center">
          <QrSvg path="/q/studio" className="h-80 w-80" />
        </div>
        <p className="text-muted-foreground">
          בפעם הראשונה מקלידות את מספר הטלפון, ומהפעם הבאה הטלפון זוכר
        </p>
      </div>

      <p className="text-sm text-muted-foreground print:hidden">
        הקוד קבוע ולא משתנה. הוא נפתח רק למתאמנת שרשומה בבוסט לשיעור כוח שמתקיים עכשיו - מרבע שעה לפני
        שהשיעור מתחיל ועד שעה אחרי שהוא נגמר. אותו קוד מופיע גם על מסך הקיוסק.
      </p>
    </div>
  )
}
