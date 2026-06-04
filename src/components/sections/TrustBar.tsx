import { motion } from 'framer-motion'
import { Building2, Car, Cpu, Factory, FlaskConical } from 'lucide-react'
import { kpis, trustIndustries } from '../../data/content'
import { FadeIn } from '../ui/FadeIn'

const industryIcons: Record<string, React.ElementType> = {
  'Real Estate': Building2,
  'Pharmaceuticals': FlaskConical,
  'Automotive': Car,
  'Manufacturing': Factory,
  'Technology': Cpu,
}

// Per-industry hover theme: border, glow shadow, bg gradient, icon colour, text colour
const industryTheme: Record<
  string,
  { border: string; shadow: string; gradient: string; icon: string; text: string }
> = {
  'Real Estate': {
    border: 'hover:border-amber-500/55',
    shadow: 'hover:shadow-[0_4px_18px_rgba(245,158,11,0.22)]',
    gradient: 'from-amber-400/[0.10] via-amber-300/[0.07] to-amber-500/[0.12]',
    icon: 'group-hover:text-amber-600',
    text: 'group-hover:text-amber-800',
  },
  'Pharmaceuticals': {
    border: 'hover:border-emerald-500/55',
    shadow: 'hover:shadow-[0_4px_18px_rgba(16,185,129,0.22)]',
    gradient: 'from-emerald-400/[0.10] via-emerald-300/[0.07] to-emerald-500/[0.12]',
    icon: 'group-hover:text-emerald-600',
    text: 'group-hover:text-emerald-800',
  },
  'Automotive': {
    border: 'hover:border-rose-500/55',
    shadow: 'hover:shadow-[0_4px_18px_rgba(244,63,94,0.22)]',
    gradient: 'from-rose-400/[0.10] via-rose-300/[0.07] to-rose-500/[0.12]',
    icon: 'group-hover:text-rose-600',
    text: 'group-hover:text-rose-800',
  },
  'Manufacturing': {
    border: 'hover:border-violet-500/55',
    shadow: 'hover:shadow-[0_4px_18px_rgba(139,92,246,0.22)]',
    gradient: 'from-violet-400/[0.10] via-violet-300/[0.07] to-violet-500/[0.12]',
    icon: 'group-hover:text-violet-600',
    text: 'group-hover:text-violet-800',
  },
  'Technology': {
    border: 'hover:border-brand/55',
    shadow: 'hover:shadow-[0_4px_18px_rgba(41,171,226,0.22)]',
    gradient: 'from-brand/[0.10] via-navy/[0.06] to-brand/[0.13]',
    icon: 'group-hover:text-brand',
    text: 'group-hover:text-navy',
  },
}

export function TrustBar() {
  return (
    <section className="relative w-full bg-surface border-y border-subtle">

      {/* ─── KPI row — full width grid ─────────────────────────────────── */}
      <div className="w-full">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-black/[0.07] px-6 lg:grid-cols-4 lg:divide-y-0 lg:px-8">
          {kpis.map((kpi, i) => {
            const accent =
              kpi.accent === 'emerald'
                ? 'text-emerald'
                : kpi.accent === 'bronze'
                  ? 'text-bronze'
                  : 'text-primary'

            return (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col justify-center px-8 py-10 lg:px-10 lg:py-12"
              >
                <span className={`font-display text-4xl font-medium lg:text-5xl ${accent}`}>
                  {kpi.value}
                </span>
                <span className="mt-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-secondary/80">
                  {kpi.label}
                </span>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* ─── Industry strip ────────────────────────────────────────────── */}
      <FadeIn>
        <div className="w-full border-t border-black/[0.07] bg-surface py-8">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">

            {/* Label */}
            <p className="mb-6 text-center font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-secondary/70">
              Our Clients are from
            </p>

            {/* Industry pills */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {trustIndustries.map((industry, i) => {
                const Icon = industryIcons[industry]
                const theme = industryTheme[industry]
                return (
                  <motion.div
                    key={industry}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 + i * 0.07, duration: 0.4 }}
                    whileHover={{ y: -3, scale: 1.03 }}
                    className={`group relative flex cursor-default items-center gap-2.5 overflow-hidden
                               border border-black/[0.08] bg-background/80
                               px-4 py-2.5
                               transition-all duration-300
                               ${theme.border} ${theme.shadow}`}
                  >
                    {/* Per-industry gradient fill */}
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute inset-0
                                 bg-gradient-to-r ${theme.gradient}
                                 opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
                    />

                    {Icon && (
                      <Icon className={`relative h-3.5 w-3.5 text-secondary/40
                                       transition-colors duration-300 ${theme.icon}`}
                      />
                    )}
                    <span className={`relative font-body text-[12px] font-medium tracking-wide
                                     text-secondary/60 transition-colors duration-300 ${theme.text}`}>
                      {industry}
                    </span>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </div>
      </FadeIn>
    </section>
  )
}
