import { FileText, Pencil, PhoneCall, Send } from 'lucide-react'
import { FadeIn } from '../ui/FadeIn'
import { Link, wrap } from './Link'
import { Heading } from './SectionIntro'

const steps = [
  {
    icon: Send,
    title: 'Tell us where and when',
    detail: 'A place, a month, and who is travelling. Or just the mood, if you have not decided.',
  },
  {
    icon: FileText,
    title: 'Get a written plan',
    detail: 'Usually within six hours: the route night by night, the hotels named, and a price per person.',
  },
  {
    icon: Pencil,
    title: 'Change anything',
    detail: 'Swap a hotel, add a night, drop a city. The price is rewritten each time, in the open.',
  },
  {
    icon: PhoneCall,
    title: 'Travel with the desk on call',
    detail: 'The people who planned it stay on it, from the first booking until you are home.',
  },
]

export function HowItWorks() {
  return (
    <section className={`${wrap} py-20 lg:py-28`} id="how-it-works">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Heading
            kicker="How it works"
            title={
              <>
                From a rough idea <span className="accent text-accent-dark">to a booked trip.</span>
              </>
            }
          />
        </div>
        <Link
          href="/enquire"
          className="inline-flex min-h-12 items-center self-start rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy lg:self-auto"
        >
          Start with step one
        </Link>
      </div>
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ icon: Icon, title, detail }, index) => (
          <li key={title}>
            <FadeIn delay={index * 0.06} className="relative h-full rounded-[1.75rem] border border-primary/[0.07] bg-white p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-sand text-accent-dark">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="font-display text-4xl text-primary/15">0{index + 1}</span>
              </div>
              <h3 className="mt-6 font-display text-[1.7rem] leading-tight text-primary">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{detail}</p>
            </FadeIn>
          </li>
        ))}
      </ol>
    </section>
  )
}
