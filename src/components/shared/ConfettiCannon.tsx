'use client'

import { useEffect } from 'react'
import confetti from 'canvas-confetti'

interface Props {
  fire: boolean
}

export default function ConfettiCannon({ fire }: Props) {
  useEffect(() => {
    if (!fire) return

    const duration = 1800
    const end = Date.now() + duration

    const frame = () => {
      confetti({
        particleCount: 2,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#835f53', '#b08d57', '#d9cbc3', '#fffdfb'],
      })
      confetti({
        particleCount: 2,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#835f53', '#b08d57', '#d9cbc3', '#fffdfb'],
      })

      if (Date.now() < end) requestAnimationFrame(frame)
    }

    frame()
  }, [fire])

  return null
}
