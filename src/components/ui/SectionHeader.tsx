import { type ReactNode } from 'react'

interface SectionHeaderProps {
  eyebrow?: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
  className?: string
  children?: ReactNode
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  className = '',
}: SectionHeaderProps) {
  const centered = align === 'center' ? 'text-center mx-auto' : ''

  return (
    <div className={`max-w-3xl ${centered} ${className}`}>
      {eyebrow && (
        <p className="mb-4 font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
          {eyebrow}
        </p>
      )}
      <h2 className="font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-5 text-[14px] leading-relaxed text-secondary">
          {subtitle}
        </p>
      )}
    </div>
  )
}
