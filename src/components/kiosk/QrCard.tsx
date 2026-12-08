import QRCode from 'qrcode'
import { headers } from 'next/headers'
import { Smartphone } from 'lucide-react'
import { createClassToken } from '@/lib/qr-access'

interface Props {
  classIds: number[]
  // Minutes until the last of these classes ends
  minutesLeft: number
}

// The kiosk's QR code: athletes who have their phone at hand scan it and log
// from the phone, so the iPad isn't the only way in between stations
export default async function QrCard({ classIds, minutesLeft }: Props) {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  if (!host) return null

  const url = `${proto}://${host}/q/${createClassToken(classIds, minutesLeft)}`
  const svg = await QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#2f211c', light: '#ffffff' },
  })

  return (
    <div className="flex items-center gap-5 rounded-2xl border border-border bg-card p-4">
      <div
        className="h-36 w-36 shrink-0 rounded-xl bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full"
        aria-label="קוד QR להזנה מהטלפון"
        role="img"
        // Generated server-side by the qrcode library from our own URL
        dangerouslySetInnerHTML={{ __html: svg }}
      />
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
