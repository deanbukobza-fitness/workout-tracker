import Logo from '@/components/shared/Logo'
import { QrCode } from 'lucide-react'

// Reached when the scanned code is from a class that's over, or the phone's
// access ran out - the fix is always the same: scan the code on the iPad
export default function QrExpiredPage() {
  return (
    <div className="min-h-screen bg-background px-5 py-12">
      <div className="max-w-sm mx-auto text-center space-y-4">
        <Logo priority className="mx-auto mb-6 h-auto w-40" />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <QrCode size={26} strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold">צריך לסרוק את הקוד מחדש</h1>
        <p className="text-muted-foreground">
          הקוד הזה כבר לא בתוקף. סרקי את הקוד שמופיע עכשיו על האייפד בסטודיו, ותיכנסי ישר להזנה.
        </p>
      </div>
    </div>
  )
}
