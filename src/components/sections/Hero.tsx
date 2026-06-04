import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { heroImages, planningTypes } from '../../data/content'
import { saveHeroIntake } from '../../lib/heroIntake'
import { scrollToSection } from '../../hooks/useScrollTo'
import type { PlanningType } from '../../types'
import { FadeIn } from '../ui/FadeIn'

export function Hero() {
  const [planningType, setPlanningType] = useState<PlanningType>(
    'Corporate Events & Conferences',
  )
  const [guestCount, setGuestCount] = useState('')

  return (
    <section
      className="relative flex min-h-screen overflow-hidden bg-background
                 lg:mt-[var(--nav-height)] lg:min-h-0 lg:h-[calc(100dvh-var(--nav-height))]"
    >

      {/* ─── Left content panel ─────────────────────────────────────────── */}
      <div className="relative z-10 flex w-full min-h-0 flex-col justify-center
                      px-6 pb-10 pt-[var(--nav-height)]
                      lg:w-[58%] lg:overflow-hidden lg:px-14 lg:pb-8 lg:pt-0
                      xl:px-20">

        {/* Vertical bronze accent rule */}
        <div className="bronze-line absolute left-0 top-0 h-full w-px" aria-hidden />

        {/* Eyebrow */}
        <FadeIn>
          <p className="font-mono text-[13px] font-medium uppercase tracking-[0.18em] text-bronze">
            Corporate Events · Private Luxury · Group & Team Travel
          </p>
        </FadeIn>

        {/* Headline */}
        <FadeIn delay={0.08}>
          <h1 className="mt-4 font-display font-medium leading-[1.06] tracking-tight text-primary
                          text-[2.4rem]
                          sm:text-[3rem]
                          lg:text-[3.4rem]
                          xl:text-[3.8rem]">
            Enterprise Travel.{' '}
            <span className="block">
              Rebuilt for{' '}
              <em className="text-bronze-light" style={{ fontStyle: 'italic' }}>Speed,</em>
            </span>
            <em style={{ fontStyle: 'italic' }}>Precision</em> & Scale.
          </h1>
        </FadeIn>

        {/* Subheadline — rephrased for impact */}
        <FadeIn delay={0.16}>
          <p className="mt-4 max-w-md text-[14.5px] leading-[1.75] text-secondary">
            One platform. Zero friction. JourneyCook replaces the traditional agency
            model with transparent pricing, a single point of accountability, and
            execution-ready quotes — delivered in 6 hours.
          </p>
        </FadeIn>

        {/* Bronze divider */}
        <FadeIn delay={0.2}>
          <div className="my-5 h-px w-10 bg-bronze/40" />
        </FadeIn>

        {/* ─── Intake command bar ───────────────────────────────────────── */}
        <FadeIn delay={0.26}>
          {/* w-full so it fills the left panel width — no max-w constraint */}
          <div className="w-full">
            <div className="flex flex-col gap-0 border border-subtle bg-card/70 backdrop-blur-sm
                            sm:flex-row sm:items-stretch">

              {/* Planning type select */}
              <div className="relative flex flex-1 flex-col
                              border-b border-subtle
                              sm:border-b-0 sm:border-r">
                <label
                  htmlFor="hero-type"
                  className="px-4 pt-3 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-secondary/80"
                >
                  I am planning a
                </label>
                <div className="relative">
                  <select
                    id="hero-type"
                    value={planningType}
                    onChange={(e) => setPlanningType(e.target.value as PlanningType)}
                    className="w-full appearance-none bg-transparent pb-3 pl-4 pr-9 text-[13px]
                               text-primary focus:outline-none"
                  >
                    {planningTypes.map((t) => (
                      <option key={t} value={t} className="bg-card">
                        {t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2
                                          h-3.5 w-3.5 -translate-y-1/2 text-secondary/50" />
                </div>
              </div>

              {/* Guest count input */}
              <div className="relative flex flex-1 flex-col
                              border-b border-subtle
                              sm:border-b-0 sm:border-r">
                <label
                  htmlFor="hero-count"
                  className="px-4 pt-3 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-secondary/80"
                >
                  For
                </label>
                <input
                  id="hero-count"
                  type="text"
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  placeholder="250 People"
                  className="bg-transparent pb-3 pl-4 pr-4 text-[13px] text-primary
                             placeholder:text-secondary/35 focus:outline-none"
                />
              </div>

              {/* CTA button — brand navy on light bg */}
              <button
                type="button"
                onClick={() => {
                  saveHeroIntake(planningType, guestCount)
                  scrollToSection('#intake')
                }}
                className="group flex items-center justify-center gap-2.5
                           bg-navy px-6 py-4
                           font-mono text-[11px] uppercase tracking-[0.15em] text-white
                           transition-all duration-300
                           hover:bg-navy-light
                           shadow-sm hover:shadow-md
                           sm:py-0 sm:whitespace-nowrap"
              >
                Get Quote
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </button>
            </div>

            <p className="mt-2.5 text-[11px] leading-relaxed text-secondary/50">
              Initial quote, destination recommendations & execution strategy in under 6 hours.
            </p>
          </div>
        </FadeIn>

        {/* ─── Inline KPIs ─────────────────────────────────────────────── */}
        <FadeIn delay={0.36}>
          <div className="mt-7 flex flex-wrap items-center gap-6 sm:gap-8">
            {[
              { value: '14.2%', label: 'Avg Cost Saving' },
              { value: '6 hrs', label: 'Quote Delivery' },
              { value: '500+', label: 'Travelers Managed' },
            ].map((stat, i) => (
              <div key={stat.label} className="flex items-center gap-8">
                {i > 0 && <div className="h-6 w-px bg-black/[0.08]" aria-hidden />}
                <div>
                  <p className="font-display text-xl font-medium text-primary">{stat.value}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-secondary/70">
                    {stat.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </FadeIn>
      </div>

      {/* ─── Right image panel — flex sibling, fills exact same height as section ── */}
      <div className="relative hidden h-full w-[42%] shrink-0 lg:block">

        {/* 3 stacked images — no individual dark overlay so they appear vivid */}
        <div
          className="grid h-full grid-rows-3"
          style={{ gap: '3px', background: '#F5F3EF' }}
        >
          {heroImages.map((img, i) => (
            <motion.div
              key={img.src}
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: 1.6,
                delay: 0.15 + i * 0.18,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative overflow-hidden"
            >
              <img
                src={img.src}
                alt={img.alt}
                className="h-full w-full object-cover"
                loading={i === 0 ? 'eager' : 'lazy'}
              />
            </motion.div>
          ))}
        </div>

        {/* Left bleed gradient — narrower so images remain vivid */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-28
                        bg-gradient-to-r from-background to-transparent" />
        {/* Top bleed — only on mobile where hero sits under fixed nav */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-12
                        bg-gradient-to-b from-background to-transparent lg:hidden" />
        {/* Bottom bleed */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20
                        bg-gradient-to-t from-background to-transparent" />
      </div>
    </section>
  )
}
