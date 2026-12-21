import { CalendarX } from 'lucide-react'
import Logo from '@/components/shared/Logo'

type Props = { searchParams: Promise<{ error?: string }> }

// The phone knows who she is, but she isn't booked into a class happening
// now (or BoostApp couldn't be checked)
export default async function StudioNotBookedPage({ searchParams }: Props) {
  const { error } = await searchParams
  return (
    <div className="min-h-screen bg-background px-5 py-12">
      <div className="max-w-sm mx-auto text-center space-y-4">
        <Logo priority className="mx-auto mb-6 h-auto w-40" />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <CalendarX size={26} strokeWidth={1.75} />
        </div>
        {error ? (
          <>
            <h1 className="text-xl font-semibold">לא הצלחנו לבדוק את ההרשמה</h1>
            <p className="text-muted-foreground">נסי לסרוק שוב בעוד רגע, או הזיני בקיוסק.</p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">לא מצאנו אותך בשיעור שמתקיים עכשיו</h1>
            <p className="text-muted-foreground">
              ההזנה מהטלפון נפתחת למי שרשומה לשיעור, מרבע שעה לפני שהוא מתחיל ועד שעה אחרי שהוא נגמר.
              אפשר תמיד להזין בקיוסק.
            </p>
          </>
        )}
        <div className="flex flex-col items-center gap-3 pt-2">
          {/* Plain links: these routes act (check, sign out) - never prefetch them */}
          <a href="/q/studio" className="font-medium text-primary underline-offset-4 hover:underline">
            לבדוק שוב
          </a>
          <a href="/q/studio/switch" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            זו לא את? החליפי משתמשת
          </a>
        </div>
      </div>
    </div>
  )
}
