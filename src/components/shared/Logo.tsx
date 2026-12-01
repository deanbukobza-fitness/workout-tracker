import Image from 'next/image'

export default function Logo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/revive-logo.png"
      alt="Revive Movement Studios"
      width={784}
      height={231}
      priority={priority}
      className={className}
    />
  )
}
