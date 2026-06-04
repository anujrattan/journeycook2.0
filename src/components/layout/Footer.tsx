import { footerColumns } from '../../data/content'
import { FadeIn } from '../ui/FadeIn'

export function Footer() {
  return (
    <footer className="border-t border-subtle bg-card">
      <div className="mx-auto max-w-7xl px-6 pt-16 pb-10 lg:px-8 lg:pt-20">

        {/* Top row */}
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">

          {/* Brand column */}
          <FadeIn>
            <div>
              {/* Logo */}
              <img
                src="/assets/logos/JC - No bg.png"
                alt="JourneyCook"
                className="h-[calc(var(--nav-height)-0.875rem)] w-auto max-h-[4.25rem] object-contain"
              />

              <p className="mt-5 max-w-xs text-[13px] leading-relaxed text-secondary/60">
                The operating system for enterprise mobility, corporate travel and
                bespoke luxury experiences.
              </p>

              {/* 6-hour badge */}
              <div className="mt-7 flex w-fit items-center gap-2.5 border border-accent/25 bg-accent/[0.06] px-3.5 py-2.5">
                <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent-dark">
                  6-Hour Quote Delivery
                </span>
              </div>
            </div>
          </FadeIn>

          {/* Link columns */}
          {footerColumns.map((col, i) => (
            <FadeIn key={col.title} delay={(i + 1) * 0.08}>
              <div>
                <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent-dark">
                  {col.title}
                </h3>
                <ul className="mt-5 space-y-3">
                  {col.links.map((link) => (
                    <li key={link}>
                      <button
                        type="button"
                        className="text-[13px] text-secondary/55 transition-colors hover:text-primary"
                      >
                        {link}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </FadeIn>
          ))}
        </div>

        {/* Bottom strip */}
        <div className="section-divider mt-14" />
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-secondary/35">
            © 2026 JourneyCook Technologies. All rights reserved.
          </p>
          <p className="text-[11px] text-secondary/25">
            Precision-engineered for enterprise mobility and luxury travel execution.
          </p>
        </div>
      </div>
    </footer>
  )
}
