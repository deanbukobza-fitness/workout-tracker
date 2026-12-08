import QRCode from 'qrcode'
import { headers } from 'next/headers'

interface Props {
  // Path on this site the code points to, e.g. "/q/<token>"
  path: string
  className?: string
}

// A QR code for a path on this site, using the host the page was opened on -
// so it points at whichever address the iPad (or admin) is using
export default async function QrSvg({ path, className }: Props) {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  if (!host) return null

  const svg = await QRCode.toString(`${proto}://${host}${path}`, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#2f211c', light: '#ffffff' },
  })

  return (
    <div
      className={`rounded-xl bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full ${className ?? ''}`}
      aria-label="קוד QR להזנה מהטלפון"
      role="img"
      // Generated server-side by the qrcode library from our own URL
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
