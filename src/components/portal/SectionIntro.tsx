import type { ReactNode } from 'react'

export const kickerClass = 'text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase'
export const titleClass = 'font-display text-[2.6rem] leading-[1.02] text-primary sm:text-5xl lg:text-6xl'

export function SectionIntro({
  kicker,
  title,
  aside,
  as = 'h2',
  divider = true,
}: {
  kicker: string
  title: ReactNode
  aside?: ReactNode
  as?: 'h1' | 'h2'
  divider?: boolean
}) {
  const Title = as
  return (
    <div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl min-w-0">
          <p className={kickerClass}>{kicker}</p>
          <Title className={`mt-4 ${titleClass}`}>{title}</Title>
        </div>
        {aside && <div className="w-full min-w-0 max-w-sm text-sm leading-relaxed text-secondary lg:text-right">{aside}</div>}
      </div>
      {divider && <div className="section-divider mt-8" aria-hidden />}
    </div>
  )
}

/** Kicker + serif title, for use inside carousels and custom layouts. */
export function Heading({
  kicker,
  title,
  lede,
  light = false,
}: {
  kicker: string
  title: ReactNode
  lede?: ReactNode
  light?: boolean
}) {
  return (
    <>
      <p className={light ? 'text-xs font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase' : kickerClass}>{kicker}</p>
      <h2 className={`mt-4 ${titleClass} ${light ? '!text-white' : ''}`}>{title}</h2>
      {lede && (
        <p className={`mt-4 max-w-xl text-[15px] leading-relaxed ${light ? 'text-white/75' : 'text-secondary'}`}>{lede}</p>
      )}
    </>
  )
}
