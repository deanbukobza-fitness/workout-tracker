'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Check, Download, X } from 'lucide-react'

interface SyncResult {
  dryRun: boolean
  activeCustomers: number
  leads: number
  created: number
  linked: number
  unhidden: number
  hidden: number
  keptManualHidden: number
  leadsError: string | null
  samples: { created: string[]; unhidden: string[]; hidden: string[] }
}

// Two steps: a preview of what would change (nothing written), then the
// real sync once confirmed
export default function ImportBoostCustomersButton() {
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<SyncResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const router = useRouter()

  async function run(dryRun: boolean) {
    setLoading(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/import-boost-customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun }),
      })
      const data = await res.json()
      if (!res.ok) {
        setIsError(true)
        setMessage(data.error || 'הסנכרון נכשל')
        return
      }
      setIsError(false)
      if (dryRun) {
        setPreview(data)
      } else {
        setPreview(null)
        setMessage(
          `הסנכרון הסתיים: ${data.created} חשבונות חדשים, ${data.unhidden} חזרו, ${data.hidden} הוסתרו, ${data.linked} קושרו לבוסט`
        )
        router.refresh()
      }
    } catch {
      setIsError(true)
      setMessage('שגיאת רשת')
    } finally {
      setLoading(false)
    }
  }

  const nothingToDo =
    preview && !preview.created && !preview.unhidden && !preview.hidden && !preview.linked

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-medium text-sm">סנכרון מתאמנות מבוסט</div>
          <div className="text-xs text-muted-foreground">
            כל הלקוחות הפעילות והמתעניינות מהשנה האחרונה מופיעות במערכת, ולקוחות שהועברו לארכיון
            בבוסט מוסתרות. רץ גם אוטומטית כל לילה
          </div>
        </div>
        {!preview && (
          <Button size="sm" variant="outline" onClick={() => run(true)} disabled={loading}>
            <Download size={14} />
            {loading ? 'בודק...' : 'בדיקה'}
          </Button>
        )}
      </div>

      {preview && (
        <div className="space-y-2 rounded-md bg-muted/50 p-3 text-sm">
          <p className="text-muted-foreground">
            בבוסט: {preview.activeCustomers} לקוחות פעילות, {preview.leads} מתעניינות
          </p>
          {preview.leadsError && (
            <p className="text-destructive">לא הצלחתי לקרוא את המתעניינות מבוסט: {preview.leadsError}</p>
          )}
          <PreviewLine label="ייווצרו חשבונות חדשים" count={preview.created} names={preview.samples.created} />
          <PreviewLine label="יחזרו מהמוסתרות" count={preview.unhidden} names={preview.samples.unhidden} />
          <PreviewLine label="יוסתרו (בארכיון בבוסט)" count={preview.hidden} names={preview.samples.hidden} />
          {preview.linked > 0 && <p>{preview.linked} חשבונות קיימים יקושרו לבוסט לפי הטלפון</p>}
          {preview.keptManualHidden > 0 && (
            <p className="text-muted-foreground">
              {preview.keptManualHidden} שהסתרת ידנית יישארו מוסתרות
            </p>
          )}
          {nothingToDo ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <p className="font-medium">הכל כבר מסונכרן</p>
              <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>
                סגירה
              </Button>
            </div>
          ) : (
            <div className="flex gap-2 pt-1">
              <Button size="sm" onClick={() => run(false)} disabled={loading}>
                <Check size={14} />
                {loading ? 'מסנכרן...' : 'אישור וסנכרון'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={loading}>
                <X size={14} />
                ביטול
              </Button>
            </div>
          )}
        </div>
      )}

      {message && (
        <p className={`text-sm ${isError ? 'text-destructive' : 'text-muted-foreground'}`}>{message}</p>
      )}
    </div>
  )
}

function PreviewLine({ label, count, names }: { label: string; count: number; names: string[] }) {
  if (!count) return null
  return (
    <div>
      <p>
        <span className="font-semibold">{count}</span> {label}
      </p>
      <p className="text-xs text-muted-foreground">
        {names.join(', ')}
        {count > names.length ? ` ועוד ${count - names.length}` : ''}
      </p>
    </div>
  )
}
