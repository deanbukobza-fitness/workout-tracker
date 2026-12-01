'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Pencil } from 'lucide-react'

interface Props {
  athleteId: string
  currentName: string
}

export default function EditNameButton({ athleteId, currentName }: Props) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleClick() {
    const input = prompt('שם:', currentName)
    if (input === null || !input.trim() || input.trim() === currentName) return
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/athletes/${athleteId}/name`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: input.trim() }),
      })
      if (!res.ok) {
        const data = await res.json()
        alert(data.error || 'שמירה נכשלה')
      } else {
        router.refresh()
      }
    } catch {
      alert('שגיאת רשת')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={loading} title="עריכת שם">
      <Pencil size={14} />
    </Button>
  )
}
