'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { registerAction } from '@/app/actions/auth'
import Link from 'next/link'

type PhoneCheck =
  | { step: 'phone' }
  | { step: 'registered' }
  | { step: 'details'; phone: string; prefillName: string | null }

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerAction, undefined)
  const [check, setCheck] = useState<PhoneCheck>({ step: 'phone' })
  const [phoneInput, setPhoneInput] = useState('')
  const [checking, setChecking] = useState(false)

  async function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault()
    setChecking(true)
    try {
      const res = await fetch(`/api/register/check-phone?phone=${encodeURIComponent(phoneInput)}`)
      const data = await res.json()
      if (data.status === 'registered') {
        setCheck({ step: 'registered' })
      } else if (data.status === 'pending') {
        setCheck({ step: 'details', phone: phoneInput, prefillName: data.name })
      } else {
        setCheck({ step: 'details', phone: phoneInput, prefillName: null })
      }
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-gradient-to-br from-pink-50 to-purple-50">
      <Card className="w-full max-w-sm shadow-lg">
        <CardHeader className="text-center">
          <div className="text-4xl mb-2">🏋️‍♀️</div>
          <CardTitle className="text-2xl">הרשמה למערכת</CardTitle>
          <CardDescription>צרי חשבון חדש</CardDescription>
        </CardHeader>
        <CardContent>
          {state?.error && (
            <div className="mb-4 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-800 text-center">
              {state.error}
            </div>
          )}

          {check.step === 'phone' && (
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">מספר טלפון</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="050-1234567"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={checking}>
                {checking ? 'בודקת...' : 'המשך'}
              </Button>
            </form>
          )}

          {check.step === 'registered' && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                מספר הטלפון הזה כבר רשום במערכת.
              </p>
              <Link href="/login" className="font-medium text-primary hover:underline">
                לעמוד הכניסה
              </Link>
            </div>
          )}

          {check.step === 'details' && (
            <form action={action} className="space-y-4">
              <input type="hidden" name="phone" value={check.phone} />
              {check.prefillName && (
                <div className="rounded-md bg-pink-50 border border-pink-200 p-3 text-sm text-pink-800 text-center">
                  מצאנו אותך! רק צריך להשלים מייל וסיסמה.
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="name">שם מלא</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="שם מלא"
                  defaultValue={check.prefillName ?? ''}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">כתובת מייל</Label>
                <Input id="email" name="email" type="email" placeholder="your@email.com" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">סיסמה</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="לפחות 6 תווים"
                  minLength={6}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={pending}>
                {pending ? 'נרשמת...' : 'הרשמה'}
              </Button>
              <button
                type="button"
                className="w-full text-xs text-muted-foreground hover:underline"
                onClick={() => setCheck({ step: 'phone' })}
              >
                טלפון אחר
              </button>
            </form>
          )}

          <p className="mt-4 text-center text-sm text-muted-foreground">
            יש לך חשבון?{' '}
            <Link href="/login" className="font-medium text-primary hover:underline">
              כניסה
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
