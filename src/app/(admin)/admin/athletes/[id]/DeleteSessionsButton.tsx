'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'

type Props =
  | { mode: 'one'; sessionId: string; label: string }
  | { mode: 'all'; athleteId: string; athleteName: string; count: number }

// Deletes one logged workout, or all of an athlete's - always after a
// confirmation, since it can't be undone
export default function DeleteSessionsButton(props: Props) {
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const router = useRouter()

  async function handleDelete() {
    const question =
      props.mode === 'one'
        ? `למחוק את האימון "${props.label}"? לא ניתן לבטל פעולה זו.`
        : `למחוק את כל ${props.count} האימונים של ${props.athleteName}? לא ניתן לבטל פעולה זו.`
    if (!confirm(question)) return

    setLoading(true)
    setFailed(false)
    const url =
      props.mode === 'one'
        ? `/api/sessions/${props.sessionId}`
        : `/api/admin/athletes/${props.athleteId}/sessions`
    const res = await fetch(url, { method: 'DELETE' }).catch(() => null)
    setLoading(false)
    if (!res?.ok) {
      setFailed(true)
      return
    }
    router.refresh()
  }

  return (
    <span className="inline-flex items-center gap-2">
      {failed && <span className="text-xs text-destructive">המחיקה נכשלה</span>}
      {props.mode === 'one' ? (
        <Button
          variant="outline"
          size="sm"
          className="text-destructive/80 hover:bg-destructive-soft hover:text-destructive"
          onClick={handleDelete}
          disabled={loading}
          title="מחיקת האימון"
        >
          <Trash2 size={14} />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="text-destructive border-destructive/40 hover:bg-destructive-soft"
          onClick={handleDelete}
          disabled={loading || props.count === 0}
        >
          <Trash2 size={14} className="ms-1" />
          {loading ? 'מוחק...' : `מחיקת כל הביצועים (${props.count})`}
        </Button>
      )}
    </span>
  )
}
