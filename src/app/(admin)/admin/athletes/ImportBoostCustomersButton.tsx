'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'

export default function ImportBoostCustomersButton() {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const router = useRouter()

  async function handleImport() {
    if (
      !confirm(
        'ייבוא זה ימשוך מ-Boost את כל הלקוחות עם הוראת קבע פעילה, וייצור להן חשבון מתאמנת מוכן (ללא מייל/סיסמה עדיין) - הן ישלימו הרשמה בעצמן לפי הטלפון. להמשיך?'
      )
    ) {
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/import-boost-customers', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setIsError(true)
        setMessage(data.error || 'הייבוא נכשל')
      } else {
        setIsError(false)
        setMessage(
          `נמצאו ${data.totalRecurring} לקוחות עם הוראת קבע פעילה: ${data.created} חשבונות חדשים נוצרו, ${data.alreadyLinked} כבר היו מקושרות, ${data.skippedNoPhone} ללא טלפון תקין ב-Boost` +
            (data.hiddenStale > 0 ? `, ${data.hiddenStale} חשבונות שלא תאמו יותר הוסתרו` : '')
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

  return (
    <div className="rounded-lg border border-border p-4 space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-medium text-sm">ייבוא לקוחות עם הוראת קבע פעילה מ-Boost</div>
          <div className="text-xs text-muted-foreground">
            יוצר חשבון מתאמנת מוכן לכל לקוחה כזו שעוד אין לה חשבון - היא תשלים הרשמה לבד בעזרת הטלפון שלה
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={handleImport} disabled={loading}>
          <Download size={14} />
          {loading ? 'מייבא...' : 'ייבוא עכשיו'}
        </Button>
      </div>
      {message && (
        <p className={`text-sm ${isError ? 'text-red-600' : 'text-muted-foreground'}`}>{message}</p>
      )}
    </div>
  )
}
