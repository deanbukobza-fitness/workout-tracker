'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2, RotateCcw } from 'lucide-react'

interface Props {
  athleteId: string
  athleteName: string
  isActive: boolean
}

export default function ToggleAthleteActiveButton({ athleteId, athleteName, isActive }: Props) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleToggle() {
    const confirmMessage = isActive
      ? `להסתיר את "${athleteName}"? ההיסטוריה שלה תישמר ואפשר לשחזר בכל רגע.`
      : `לשחזר את "${athleteName}"?`
    if (!confirm(confirmMessage)) return

    setLoading(true)
    try {
      await fetch(`/api/admin/athletes/${athleteId}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !isActive }),
      })
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleToggle}
      disabled={loading}
      title={isActive ? 'הסתרת מתאמנת' : 'שחזור מתאמנת'}
      className={isActive ? 'text-destructive/70 hover:text-destructive hover:bg-destructive-soft' : ''}
    >
      {isActive ? <Trash2 size={14} /> : <RotateCcw size={14} />}
    </Button>
  )
}
