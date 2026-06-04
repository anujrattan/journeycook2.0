import { motion } from 'framer-motion'
import { processSteps } from '../../data/content'
import { FadeIn } from '../ui/FadeIn'

export function HowItWorks() {
  return (
    <section id="process" className="scroll-mt-24 bg-background pt-14 pb-28 lg:pt-16 lg:pb-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        {/* Header */}
        <FadeIn>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
                — The JourneyCook Advantage
              </p>
              <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
                A Simpler Way to Plan{' '}
                <em style={{ fontStyle: 'italic' }}>High-Stakes</em> Travel.
              </h2>
            </div>
          </div>
        </FadeIn>

        <div className="section-divider mt-12 mb-14" aria-hidden />

        {/* Steps grid */}
        <div className="grid gap-px border border-subtle sm:grid-cols-2 lg:grid-cols-4" style={{ background: 'rgba(0,0,0,0.07)' }}>
          {processSteps.map((step, i) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.55, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex flex-col bg-background p-8 transition-colors duration-300 hover:bg-card lg:p-10"
            >
              {/* Decorative large number */}
              <span
                className="absolute right-6 top-6 font-display text-[5.5rem] font-medium leading-none text-accent/[0.1] select-none transition-all duration-500 group-hover:text-accent/[0.18]"
                aria-hidden
              >
                {step.number}
              </span>

              {/* Step number badge */}
              <div className="mb-6 inline-flex">
                <span className="border border-bronze/40 bg-bronze/[0.06] px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-bronze">
                  Step {step.number}
                </span>
              </div>

              <h3 className="relative font-display text-xl font-medium leading-snug text-primary lg:text-2xl">
                {step.title}
              </h3>

              <p className="mt-4 text-[13px] leading-relaxed text-secondary">
                {step.description}
              </p>

              {/* Bottom accent on hover */}
              <div className="absolute bottom-0 inset-x-0 h-px scale-x-0 bg-bronze/30 transition-transform duration-500 group-hover:scale-x-100" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
