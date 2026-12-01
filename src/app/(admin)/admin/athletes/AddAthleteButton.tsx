'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { UserPlus, Copy, Check } from 'lucide-react'

export default function AddAthleteButton() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ password: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const router = useRouter()

  function reset() {
    setName('')
    setEmail('')
    setPhone('')
    setError(null)
    setResult(null)
  }

  async function handleSubmit() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/athletes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'ההוספה נכשלה')
      } else {
        setResult({ password: data.password })
        router.refresh()
      }
    } catch {
      setError('שגיאת רשת')
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    if (!result) return
    await navigator.clipboard.writeText(result.password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          reset()
          setOpen(true)
        }}
      >
        <UserPlus size={14} className="ms-1" />
        הוספת מתאמנת
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          {!result ? (
            <>
              <DialogHeader>
                <DialogTitle>הוספת מתאמנת חדשה</DialogTitle>
                <DialogDescription>ייווצר חשבון עם סיסמה אקראית שתוכלי למסור לה.</DialogDescription>
              </DialogHeader>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="new-name">שם מלא</Label>
                  <Input id="new-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-email">מייל</Label>
                  <Input
                    id="new-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-phone">טלפון (אופציונלי)</Label>
                  <Input
                    id="new-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleSubmit} disabled={loading || !name || !email}>
                  {loading ? 'יוצרת...' : 'יצירה'}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>המתאמנת נוצרה בהצלחה</DialogTitle>
                <DialogDescription>
                  הסיסמה מוצגת פעם אחת בלבד. העתיקי אותה ומסרי אותה למתאמנת, יחד עם המייל {email}.
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2">
                <Input readOnly value={result.password} className="font-mono" />
                <Button type="button" variant="outline" size="icon" onClick={handleCopy}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setOpen(false)}>סגירה</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
