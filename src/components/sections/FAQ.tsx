import { faqItems } from '../../data/content'
import { Accordion } from '../ui/Accordion'
import { FadeIn } from '../ui/FadeIn'

export function FAQ() {
  return (
    <section id="faq" className="scroll-mt-24 bg-background py-28 lg:py-36">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid gap-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 xl:gap-24">

          {/* Left */}
          <FadeIn>
            <div className="lg:pt-2">
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
                — System Transparency
              </p>
              <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
                Frequently{' '}
                <em style={{ fontStyle: 'italic' }}>Answered</em>{' '}
                Questions.
              </h2>
              <p className="mt-6 text-[14px] leading-relaxed text-secondary">
                Direct answers to what corporate planners, families, and
                individual travelers ask most.
              </p>
            </div>
          </FadeIn>

          {/* Right */}
          <FadeIn delay={0.12}>
            <Accordion items={faqItems} />
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
