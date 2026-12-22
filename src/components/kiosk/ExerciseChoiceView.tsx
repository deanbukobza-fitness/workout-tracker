import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react'
import LevelLadder, { NextLevelLine } from '@/components/progress/LevelLadder'
import { tapCard, tapPill } from '@/components/kiosk/tap-styles'

export interface ExerciseChoiceItem {
  slot: number
  // Shown above the name instead of "תרגיל {slot}" (e.g. "תחנה 3")
  caption?: string
  exerciseId: string
  exerciseName: string
  // Her record in it (e.g. "12.5 ק״ג בכל צד × 8 חזרות"), so a glance at
  // this screen is enough - no need to open the exercise to see it
  best?: string | null
  // Her level in it, when the exercise has real levels, and the nearest set
  // for the next one - null next level: she's at the top
  level?: string | null
  nextLevel?: { label: string; target: string; alternative?: string | null } | null
}

interface Props {
  athleteName: string
  items: ExerciseChoiceItem[]
  // Links (phone pages) or callbacks (the kiosk's single screen)
  hrefFor?: (exerciseId: string) => string
  onPick?: (exerciseId: string) => void
  // `plain`: a full page load, never prefetched - for a link that does
  // something (like signing out), not just shows a page
  back: { label: string; href?: string; onClick?: () => void; plain?: boolean }
  // Under the list (e.g. "another exercise")
  footer?: ReactNode
  // A heading right above the exercise cards (e.g. on phones)
  listTitle?: string
}

// "Hi <first name>, which exercise?" - shared by the phone pages and the kiosk
export default function ExerciseChoiceView({ athleteName, items, hrefFor, onPick, back, footer, listTitle }: Props) {
  const card = `${tapCard} flex w-full items-center gap-4 py-8 px-5`
  const cardBody = (item: ExerciseChoiceItem) => (
    <>
      <div className="flex-1 text-center">
        <span className="block text-xs tracking-wide text-muted-foreground mb-2">
          {item.caption ?? `תרגיל ${item.slot}`}
        </span>
        <span className="block text-xl font-semibold">{item.exerciseName}</span>
        {item.best && (
          <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-success-soft px-4 py-1.5 text-success">
            <Trophy size={16} strokeWidth={2} className="shrink-0" />
            <span className="whitespace-nowrap text-sm">השיא שלך:</span>
            <span className="text-base font-semibold tabular-nums">{item.best}</span>
          </span>
        )}
        {item.level && (
          <>
            <LevelLadder current={item.level} className="mt-3" />
            <NextLevelLine next={item.nextLevel ?? null} className="mt-1.5" />
          </>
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
        ) : back.plain ? (
          <a href={back.href ?? '/'} className={`${tapPill} mb-6 text-sm`}>
            <ChevronRight size={18} />
            {back.label}
          </a>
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

        {listTitle && items.length > 0 && (
          <h2 className="mb-4 text-center text-lg font-semibold">{listTitle}</h2>
        )}

        {items.length === 0 ? (
          <p className="text-muted-foreground text-center">לא הוגדרו תרגילי מפתח להיום</p>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((item) =>
              onPick ? (
                <button key={item.exerciseId} type="button" onClick={() => onPick(item.exerciseId)} className={card}>
                  {cardBody(item)}
                </button>
              ) : (
                <Link key={item.exerciseId} href={hrefFor!(item.exerciseId)} className={card}>
                  {cardBody(item)}
                </Link>
              )
            )}
          </div>
        )}

        {footer && <div className="mt-6">{footer}</div>}
      </div>
    </div>
  )
}
