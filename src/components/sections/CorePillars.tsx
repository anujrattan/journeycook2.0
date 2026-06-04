import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { pillars } from '../../data/content'
import { scrollToSection } from '../../hooks/useScrollTo'
import { FadeIn } from '../ui/FadeIn'

const pillarNums = ['01', '02', '03']

export function CorePillars() {
  return (
    <section id="pillars" className="scroll-mt-24 bg-background py-28 lg:py-36">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        {/* Header */}
        <FadeIn>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
                — Service Architecture
              </p>
              <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
                Three Architectures.{' '}
                <em style={{ fontStyle: 'italic' }}>One Standard</em> of Precision.
              </h2>
            </div>
            <p className="max-w-sm text-[14px] leading-relaxed text-secondary lg:text-right">
              A single operational framework replacing fragmented vendor coordination,
              hidden costs, and broken communication.
            </p>
          </div>
        </FadeIn>

        {/* Section divider */}
        <div className="section-divider mt-12 mb-14" aria-hidden />

        {/* Pillar cards */}
        <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
          {pillars.map((pillar, index) => (
            <FadeIn key={pillar.id} delay={index * 0.1}>
              <motion.article
                whileHover={{ y: -6 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="group relative flex h-full min-h-[560px] flex-col overflow-hidden border border-subtle bg-card card-shadow card-shadow-hover
                           before:absolute before:inset-x-0 before:top-0 before:z-20 before:h-[3px] before:origin-left
                           before:scale-x-0 before:bg-gradient-to-r before:from-accent before:to-brand
                           before:transition-transform before:duration-500 group-hover:before:scale-x-100"
              >
                {/* Full-bleed background image */}
                <div className="absolute inset-0">
                  <img
                    src={pillar.image}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  {/* Dark gradient from bottom */}
                  <div className="absolute inset-0 bg-gradient-to-t from-card via-card/90 to-card/40" />
                </div>

                {/* Decorative number */}
                <div
                  className="absolute right-5 top-5 font-display text-[5rem] font-medium leading-none text-accent/[0.12] select-none"
                  aria-hidden
                >
                  {pillarNums[index]}
                </div>

                {/* Content anchored to bottom */}
                <div className="relative z-10 mt-auto flex flex-col p-7 lg:p-8">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-bronze">
                    Ideal For · {pillar.idealFor}
                  </p>

                  <h3 className="mt-3 font-display text-[1.6rem] font-medium leading-tight text-primary">
                    {pillar.title}
                  </h3>

                  <ul className="mt-5 space-y-2">
                    {pillar.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-[13px] text-secondary"
                      >
                        <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                        {item}
                      </li>
                    ))}
                  </ul>

                  <p className="mt-5 text-[13px] leading-relaxed text-secondary/80">
                    {pillar.description}
                  </p>

                  {/* Divider */}
                  <div className="my-6 h-px w-full bg-gradient-to-r from-accent/30 via-brand/15 to-transparent" />

                  <button
                    type="button"
                    onClick={() => scrollToSection('#intake')}
                    className="group/cta inline-flex items-center gap-2 font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-accent transition-colors hover:text-accent-dark"
                  >
                    {pillar.cta}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-1" />
                  </button>
                </div>
              </motion.article>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}
