'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { loginAction } from '@/app/actions/auth'
import Link from 'next/link'
import { Suspense } from 'react'

function LoginContent() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const searchParams = useSearchParams()
  const registered = searchParams.get('registered')
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    try {
      const result = await loginAction(formData)
      if (result?.error) setError(result.error)
      else router.push('/dashboard')
    } catch {
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-10">
      <div className="mb-8 text-center">
        <div className="text-4xl font-light tracking-[0.25em] text-primary">REVIVE</div>
        <div className="mt-2 text-sm text-muted-foreground">סטודיו לאימוני כוח</div>
      </div>
      <Card className="w-full max-w-sm py-6">
        <CardContent className="px-6">
          {registered && (
            <div className="mb-4 rounded-lg bg-success-soft p-3 text-sm text-success text-center">
              נרשמת בהצלחה! כנסי עם הפרטים שלך
            </div>
          )}
          {error && (
            <div className="mb-4 rounded-lg bg-destructive-soft p-3 text-sm text-destructive text-center">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">כתובת מייל</Label>
              <Input id="email" name="email" type="email" placeholder="your@email.com" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">סיסמה</Label>
              <Input id="password" name="password" type="password" placeholder="••••••" required />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? 'מתחברת...' : 'כניסה'}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            אין לך חשבון?{' '}
            <Link href="/register" className="font-medium text-primary hover:underline">
              הרשמי כאן
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  )
}
