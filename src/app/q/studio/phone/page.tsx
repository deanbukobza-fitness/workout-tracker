import { Smartphone } from 'lucide-react'
import Logo from '@/components/shared/Logo'
import { getQrAccess } from '@/lib/qr-access'

const ERRORS: Record<string, string> = {
  'not-found': 'לא מצאנו את המספר הזה ברשימת הרשומות לשיעור שמתקיים עכשיו. אפשר להזין בקיוסק.',
  unavailable: 'לא הצלחנו לבדוק את ההרשמה כרגע. נסי שוב בעוד רגע, או הזיני בקיוסק.',
  'test-not-found': 'קוד בדיקה: המספר לא נמצא אצלנו, וגם לא בבוסט כלקוחה או כמתעניינת.',
}

type Props = { searchParams: Promise<{ error?: string }> }

// First scan on this phone: she enters her phone number once (the one she
// gave the studio), and the phone remembers her after that
export default async function StudioPhonePage({ searchParams }: Props) {
  const { error } = await searchParams
  // The admin's test pass is on this phone (any athlete may enter, no class)
  const access = await getQrAccess()
  const testMode = !!access && access.classIds.length === 0
  return (
    <div className="min-h-screen bg-background px-5 py-10">
      <div className="max-w-sm mx-auto space-y-6">
        <div className="text-center space-y-2">
          <Logo priority className="mx-auto mb-4 h-auto w-40" />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
            <Smartphone size={26} strokeWidth={1.75} />
          </div>
          {testMode && (
            <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
              קוד בדיקה פעיל
            </span>
          )}
          <h1 className="text-xl font-semibold">מה מספר הטלפון שלך?</h1>
          <p className="text-sm text-muted-foreground">
            המספר שרשום אצלנו בסטודיו. רק בפעם הראשונה - אחר כך הטלפון יזכור אותך.
          </p>
        </div>

        <form action="/q/studio/identify" method="post" className="space-y-4">
          <input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder="050-0000000"
            dir="ltr"
            className="h-14 w-full rounded-xl border border-border bg-card px-4 text-center text-2xl tabular-nums tracking-wide outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
          {error && ERRORS[error] && <p className="text-center text-sm text-destructive">{ERRORS[error]}</p>}
          <button
            type="submit"
            className="w-full rounded-2xl bg-primary py-4 text-lg font-semibold text-primary-foreground shadow-[0_4px_0_0] shadow-primary/40 transition-all active:translate-y-[4px] active:shadow-none"
          >
            כניסה לאימון
          </button>
        </form>
      </div>
    </div>
  )
}
