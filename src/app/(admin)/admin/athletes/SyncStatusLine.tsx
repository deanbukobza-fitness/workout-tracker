import { RefreshCw } from 'lucide-react'

export interface SyncStatusView {
  kind: string
  lastRunAt: Date
  ok: boolean
  created: number
  error: string | null
}

const NIGHTLY_STALE_MS = 36 * 60 * 60 * 1000

const when = (d: Date) =>
  new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)

// One quiet line: the BoostApp sync runs by itself (nightly, and every ten
// minutes during classes - see src/lib/sync-boost-people.ts); this only
// shows that it's alive, in red when a run failed or the nightly one stopped.
export default function SyncStatusLine({ statuses }: { statuses: SyncStatusView[] }) {
  const byKind = new Map(statuses.map((s) => [s.kind, s]))
  const nightly = byKind.get('nightly')
  const recent = byKind.get('recent')
  const nightlyStale = !!nightly && Date.now() - nightly.lastRunAt.getTime() > NIGHTLY_STALE_MS

  const part = (label: string, s: SyncStatusView | undefined, empty: string) => {
    if (!s) return <span>{label}: {empty}</span>
    const failed = !s.ok
    return (
      <span className={failed ? 'text-destructive' : undefined}>
        {label}: {when(s.lastRunAt)}
        {failed ? ` — נכשל${s.error ? ` (${s.error})` : ''}` : s.created > 0 ? ` — ${s.created} חדשות` : ''}
      </span>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1 font-medium">
        <RefreshCw size={12} />
        סנכרון אוטומטי מבוסט
      </span>
      {part('לילי', nightly, 'ירוץ הלילה')}
      {part('בזמן שיעור', recent, 'ירוץ בשיעור הבא')}
      {nightlyStale && <span className="text-destructive">הסנכרון הלילי לא רץ ביממה וחצי האחרונות</span>}
    </div>
  )
}
