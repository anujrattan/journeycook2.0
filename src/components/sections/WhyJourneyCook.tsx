import { motion } from 'framer-motion'
import {
  ArrowRight,
  CalendarClock,
  Check,
  CircleDollarSign,
  Headphones,
  Network,
  Route,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { comparisonRows } from '../../data/content'
import type { ComparisonIcon } from '../../types'
import { FadeIn } from '../ui/FadeIn'

const iconMap: Record<ComparisonIcon, LucideIcon> = {
  coordination: Network,
  timeline: CalendarClock,
  pricing: CircleDollarSign,
  accountability: UserRound,
  support: Headphones,
  itinerary: Route,
}

export function WhyJourneyCook() {
  return (
    <section
      id="why"
      className="scroll-mt-[var(--nav-height)] bg-background pt-28 pb-14 lg:pt-36 lg:pb-16"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <FadeIn>
          <div className="max-w-3xl">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
              — The Difference
            </p>
            <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
              A Better Way to Plan{' '}
              <em style={{ fontStyle: 'italic' }}>Any</em> Trip
            </h2>
            <p className="mt-5 max-w-2xl text-[15px] leading-[1.75] text-secondary">
              Whether you are organizing a company event, a group incentive, or a
              private luxury journey — you deserve clarity, speed, and one team
              that stays with you from the first quote to the final detail.
            </p>
          </div>
        </FadeIn>

        {/* Summary highlights */}
        <FadeIn delay={0.08}>
          <div className="mt-10 grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Corporate & private', detail: 'Conferences, offsites, luxury trips, families' },
              { label: 'Quote in 6 hours', detail: 'Clear options, not endless calls' },
              { label: 'One accountable team', detail: 'Same contacts start to finish' },
            ].map((item) => (
              <div
                key={item.label}
                className="border border-subtle border-l-[3px] border-l-accent bg-surface px-5 py-4 card-shadow"
              >
                <p className="font-display text-lg font-medium text-primary">
                  {item.label}
                </p>
                <p className="mt-1 text-[13px] text-secondary">{item.detail}</p>
              </div>
            ))}
          </div>
        </FadeIn>

        <div className="section-divider mt-14 mb-10" aria-hidden />

        {/* Column legend — desktop */}
        <FadeIn delay={0.1}>
          <div className="mb-6 hidden items-stretch gap-4 lg:grid lg:grid-cols-2">
            <div className="flex items-center gap-3 rounded-sm border border-subtle bg-surface/80 px-5 py-3.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted/15">
                <X className="h-4 w-4 text-muted" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-secondary">
                  Typical travel agency
                </p>
                <p className="text-[12px] text-secondary/70">
                  Fragmented, slow, hard to compare
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-sm border border-navy/15 bg-navy/[0.04] px-5 py-3.5 card-shadow">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy/10">
                <Check className="h-4 w-4 text-navy" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-navy">
                  With JourneyCook
                </p>
                <p className="text-[12px] text-secondary/80">
                  Unified, transparent, built for you
                </p>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Comparison cards */}
        <div className="space-y-5">
          {comparisonRows.map((row, i) => {
            const Icon = iconMap[row.icon]
            return (
              <FadeIn key={row.topic} delay={0.05 + i * 0.04}>
                <motion.article
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden rounded-sm border border-subtle bg-surface card-shadow card-shadow-hover"
                >
                  {/* Topic strip */}
                  <div className="flex items-center gap-3 border-b border-subtle bg-background/60 px-5 py-3.5 sm:px-6">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-accent/25 bg-accent/[0.08]">
                      <Icon className="h-4 w-4 text-accent-dark" />
                    </div>
                    <p className="font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-bronze">
                      {row.topic}
                    </p>
                  </div>

                  {/* Side-by-side comparison */}
                  <div className="grid lg:grid-cols-2">
                    {/* Traditional */}
                    <div className="relative border-b border-subtle bg-[#F0F3F8] p-5 sm:p-6 lg:border-b-0 lg:border-r">
                      <div className="mb-3 flex items-center gap-2 lg:hidden">
                        <X className="h-3.5 w-3.5 text-muted" />
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-secondary/70">
                          Typical agency
                        </span>
                      </div>
                      <p className="text-[15px] font-medium leading-snug text-secondary">
                        {row.traditional}
                      </p>
                      <p className="mt-2 text-[13px] leading-relaxed text-secondary/75">
                        {row.traditionalDetail}
                      </p>
                    </div>

                    {/* JourneyCook */}
                    <div className="relative bg-gradient-to-br from-accent/[0.06] via-navy/[0.03] to-brand/[0.05] p-5 sm:p-6">
                      <div
                        className="absolute inset-y-0 left-0 hidden w-1 bg-gradient-to-b from-accent via-brand/60 to-brand/30 lg:block"
                        aria-hidden
                      />
                      <div className="mb-3 flex items-center gap-2 lg:hidden">
                        <Check className="h-3.5 w-3.5 text-navy" />
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-navy">
                          JourneyCook
                        </span>
                      </div>
                      <p className="text-[15px] font-medium leading-snug text-primary">
                        {row.journeycook}
                      </p>
                      <p className="mt-2 text-[13px] leading-relaxed text-secondary">
                        {row.journeycookDetail}
                      </p>
                      <div className="mt-4 hidden items-center gap-1.5 text-navy/70 lg:flex">
                        <ArrowRight className="h-3.5 w-3.5" />
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em]">
                          Included in every engagement
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.article>
              </FadeIn>
            )
          })}
        </div>

        {/* Closing note */}
        <FadeIn delay={0.2}>
          <p className="mt-8 max-w-2xl text-[14px] leading-relaxed text-secondary/90">
            No matter the size of your group or the purpose of the trip, the
            process stays the same: tell us what you need, review your quote,
            and travel with a team that already knows your plan.
          </p>
        </FadeIn>
      </div>
    </section>
  )
}
