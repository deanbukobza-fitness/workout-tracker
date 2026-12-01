'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart2, Dumbbell, Home, User } from 'lucide-react'

const tabs = [
  { href: '/dashboard', label: 'בית', icon: Home },
  { href: '/log', label: 'אימון', icon: Dumbbell },
  { href: '/progress', label: 'התקדמות', icon: BarChart2 },
  { href: '/profile', label: 'פרופיל', icon: User },
]

export default function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 right-0 left-0 z-50 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="flex max-w-xl mx-auto">
        {tabs.map(({ href, label, icon: Icon }) => {
          const isActive = pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center justify-center pt-2.5 pb-2 gap-1 text-[11px] transition-colors ${
                isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon size={21} strokeWidth={isActive ? 2 : 1.5} />
              <span>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
