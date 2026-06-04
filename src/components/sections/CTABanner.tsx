import { motion } from 'framer-motion'
import { scrollToSection } from '../../hooks/useScrollTo'
import { FadeIn } from '../ui/FadeIn'

export function CTABanner() {
  return (
    // One dramatic dark section — brand navy bg, white text & white CTA
    <section className="relative overflow-hidden py-24 lg:py-32" style={{ background: '#0B1426' }}>
      {/* Decorative watermark */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        aria-hidden
      >
        <span
          className="select-none whitespace-nowrap font-display text-[10rem] font-medium lg:text-[16rem]"
          style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.03)' }}
        >
          Quote
        </span>
      </div>

      {/* Subtle top border */}
      <div
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{
          background:
            'linear-gradient(to right, rgba(184,107,63,0.85), rgba(41,171,226,0.65) 50%, transparent)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-4xl px-6 text-center lg:px-8">
        <FadeIn>
          <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em]"
             style={{ color: 'rgba(212, 139, 98, 0.95)' }}>
            — Ready to Begin
          </p>
          <h2 className="mt-5 font-display text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl"
              style={{ color: '#EEF4FF' }}>
            Get Your Travel Quote{' '}
            <em style={{ fontStyle: 'italic' }}>Today.</em>
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-[15px] leading-relaxed"
             style={{ color: 'rgba(148,163,184,0.9)' }}>
            Share your requirements and receive a precise, execution-ready travel quote
            within 6 hours. No templates. No generic quotes.
          </p>
        </FadeIn>

        <FadeIn delay={0.15}>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <motion.button
              type="button"
              onClick={() => scrollToSection('#intake')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group inline-flex items-center gap-3 px-8 py-4
                         font-mono text-[12px] font-medium uppercase tracking-[0.16em]
                         transition-all duration-300"
              style={{ background: '#FFFFFF', color: '#0B1426' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#EEF4FF' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#FFFFFF' }}
            >
              Request a Quote
              <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
            </motion.button>

            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em]"
                    style={{ color: 'rgba(148,163,184,0.85)' }}>
                Response in under 6 hours
              </span>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}
