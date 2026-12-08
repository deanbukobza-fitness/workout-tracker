import { Smartphone } from 'lucide-react'
import { createClassToken } from '@/lib/qr-access'
import QrSvg from '@/components/kiosk/QrSvg'

interface Props {
  classIds: number[]
  // Minutes until the last of these classes ends
  minutesLeft: number
}

// The kiosk's QR code: athletes who have their phone at hand scan it and log
// from the phone, so the iPad isn't the only way in between stations
export default function QrCard({ classIds, minutesLeft }: Props) {
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-border bg-card p-4">
      <QrSvg path={`/q/${createClassToken(classIds, minutesLeft)}`} className="h-36 w-36 shrink-0" />
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-lg">
          <Smartphone size={18} className="text-primary" />
          יש לך טלפון ליד?
        </div>
        <p className="text-muted-foreground">
          סרקי את הקוד עם המצלמה ותזיני מהטלפון. בלי להוריד כלום ובלי סיסמה.
        </p>
      </div>
    </div>
  )
}
