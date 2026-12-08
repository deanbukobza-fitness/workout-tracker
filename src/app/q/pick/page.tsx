import { redirect } from 'next/navigation'
import { getQrAccess } from '@/lib/qr-access'
import AthletePicker from '@/app/kiosk/AthletePicker'
import Logo from '@/components/shared/Logo'

// First scan on this phone: she picks her name once, and the phone
// remembers her after that
export default async function QrPickPage() {
  const access = await getQrAccess()
  if (!access) redirect('/q/expired')

  return (
    <div className="min-h-screen bg-background px-5 py-8">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <Logo priority className="mx-auto mb-4 h-auto w-40" />
          <h1 className="text-xl font-semibold">מה שמך?</h1>
          <p className="text-sm text-muted-foreground">
            לחצי על השם שלך. הטלפון יזכור אותך, ובפעם הבאה תגיעי ישר לתרגילים.
          </p>
        </div>
        <AthletePicker
          liveClassId={access.classIds.length === 1 ? access.classIds[0] : null}
          basePath="/q/select"
        />
      </div>
    </div>
  )
}
