import { type ReactNode } from 'react'

interface EyebrowProps {
  children: ReactNode
  className?: string
}

export function Eyebrow({ children, className = '' }: EyebrowProps) {
  return (
    <p
      className={`font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze ${className}`}
    >
      {children}
    </p>
  )
}
