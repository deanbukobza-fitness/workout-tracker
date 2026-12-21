import { Smartphone } from 'lucide-react'
import QrSvg from '@/components/kiosk/QrSvg'

// The kiosk's QR code - the same fixed code as at the entrance (/q/studio):
// athletes with their phone at hand scan it and log the whole workout from
// the phone, so the iPad isn't the only way in between stations
export default function QrCard() {
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-border bg-card p-4">
      <QrSvg path="/q/studio" className="h-36 w-36 shrink-0" />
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
