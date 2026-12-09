import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { tapCard, tapPill } from '@/components/kiosk/tap-styles'

export interface ExerciseChoiceItem {
  slot: number
  exerciseId: string
  exerciseName: string
  // Logged today (e.g. "40 ק״ג × 8") - shown for reference; opening the
  // exercise shows it and lets her update it
  done?: string | null
}

interface Props {
  athleteName: string
  items: ExerciseChoiceItem[]
  // Links (phone pages) or callbacks (the kiosk's single screen)
  hrefFor?: (exerciseId: string) => string
  onPick?: (exerciseId: string) => void
  back: { label: string; href?: string; onClick?: () => void }
}

// "Hi <first name>, which exercise?" - shared by the phone pages and the kiosk
export default function ExerciseChoiceView({ athleteName, items, hrefFor, onPick, back }: Props) {
  const card = `${tapCard} flex w-full items-center gap-4 py-8 px-5`
  const cardBody = (item: ExerciseChoiceItem) => (
    <>
      <div className="flex-1 text-center">
        <span className="block text-xs tracking-wide text-muted-foreground mb-2">תרגיל {item.slot}</span>
        <span className="block text-xl font-semibold">{item.exerciseName}</span>
        {item.done && (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-success-soft px-3 py-1 text-sm text-success">
            <Check size={14} strokeWidth={2.5} />
            היום: {item.done}
          </span>
        )}
      </div>
      {/* Points forward (left, in RTL) - this card leads somewhere */}
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <ChevronLeft size={22} />
      </span>
    </>
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-xl mx-auto px-5 py-8">
        {back.onClick ? (
          <button type="button" onClick={back.onClick} className={`${tapPill} mb-6 text-sm`}>
            <ChevronRight size={18} />
            {back.label}
          </button>
        ) : (
          <Link href={back.href ?? '/'} className={`${tapPill} mb-6 text-sm`}>
            <ChevronRight size={18} />
            {back.label}
          </Link>
        )}

        <h1 className="text-2xl font-semibold text-center mb-2">
          היי {athleteName.trim().split(/\s+/)[0]}!
        </h1>
        <p className="text-center text-muted-foreground mb-8">איזה תרגיל מתחילות?</p>

        {items.length === 0 ? (
          <p className="text-muted-foreground text-center">לא הוגדרו תרגילי מפתח להיום</p>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((item) =>
              onPick ? (
                <button key={item.slot} type="button" onClick={() => onPick(item.exerciseId)} className={card}>
                  {cardBody(item)}
                </button>
              ) : (
                <Link key={item.slot} href={hrefFor!(item.exerciseId)} className={card}>
                  {cardBody(item)}
                </Link>
              )
            )}
          </div>
        )}
      </div>
    </div>
  )
}
