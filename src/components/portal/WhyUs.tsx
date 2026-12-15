import { Check, Minus } from 'lucide-react'
import { FadeIn } from '../ui/FadeIn'
import { wrap } from './Link'
import { Heading } from './SectionIntro'

const rows = [
  {
    topic: 'Hotels',
    diy: 'Hundreds to compare, reviews to second-guess',
    agent: 'A category, “or similar”',
    us: 'Named before anything is held',
  },
  {
    topic: 'Price',
    diy: 'Changes at checkout, one booking at a time',
    agent: 'A package figure, extras added later',
    us: 'Per person, in writing, line by line',
  },
  {
    topic: 'Route',
    diy: 'Your own research, transfers left to chance',
    agent: 'A fixed circuit with a city a day',
    us: 'Written night by night, around your pace',
  },
  {
    topic: 'Changes',
    diy: 'Rebook each piece yourself',
    agent: 'Back to a sales queue',
    us: 'Rewritten by the same desk, in the open',
  },
  {
    topic: 'On the trip',
    diy: 'On your own',
    agent: 'A call centre',
    us: 'The people who planned it',
  },
]

export function WhyUs() {
  return (
    <section className="relative overflow-hidden bg-ink py-20 text-white lg:py-28">
      <div className="pointer-events-none absolute -top-40 right-[-10%] size-[36rem] rounded-full bg-navy/50 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute bottom-[-12rem] left-[-8%] size-[30rem] rounded-full bg-accent/20 blur-3xl" aria-hidden />
      <div className={`${wrap} relative`}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-end">
          <div>
            <Heading
              light
              kicker="Why JourneyCook"
              title={
                <>
                  A travel desk, <span className="italic text-[#F3D3B8]">not a booking engine.</span>
                </>
              }
            />
          </div>
          <p className="max-w-lg text-[15px] leading-relaxed text-white/70 lg:justify-self-end">
            Booking sites give you choice. Package agents give you a brochure. We give you one plan that already fits
            together, with a person attached to it.
          </p>
        </div>

        <FadeIn>
          <ul className="mt-12 grid gap-3 lg:hidden">
            {rows.map((row) => (
              <li key={row.topic} className="rounded-[1.5rem] bg-white/[0.05] p-5 ring-1 ring-white/10">
                <p className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">{row.topic}</p>
                <p className="mt-3 flex items-start gap-2 text-[15px] font-medium text-white">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#F3D3B8]" aria-hidden />
                  <span>
                    <span className="sr-only">JourneyCook: </span>
                    {row.us}
                  </span>
                </p>
                <dl className="mt-4 grid gap-2 border-t border-white/10 pt-4 text-[13px] text-white/55">
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-white/40">On your own</dt>
                    <dd>{row.diy}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-white/40">Package agent</dt>
                    <dd>{row.agent}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-14 hidden overflow-hidden rounded-[1.75rem] ring-1 ring-white/10 lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-white/[0.04]">
                  <th scope="col" className="w-[16%] px-6 py-5 text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">
                    <span className="sr-only">Topic</span>
                  </th>
                  <th scope="col" className="px-6 py-5 font-medium text-white/60">Booking it yourself</th>
                  <th scope="col" className="px-6 py-5 font-medium text-white/60">A typical package agent</th>
                  <th scope="col" className="bg-white/[0.07] px-6 py-5 font-display text-xl text-white">
                    <span className="flex items-center gap-3">
                      <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={32} height={32} className="size-8 rounded-full" />
                      JourneyCook
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.topic} className="border-t border-white/10">
                    <th scope="row" className="px-6 py-5 font-semibold text-white">{row.topic}</th>
                    <td className="px-6 py-5 text-white/55">
                      <span className="flex items-start gap-2">
                        <Minus className="mt-0.5 size-4 shrink-0 text-white/30" aria-hidden />
                        {row.diy}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-white/55">
                      <span className="flex items-start gap-2">
                        <Minus className="mt-0.5 size-4 shrink-0 text-white/30" aria-hidden />
                        {row.agent}
                      </span>
                    </td>
                    <td className="bg-white/[0.07] px-6 py-5 font-medium text-white">
                      <span className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#F3D3B8]" aria-hidden />
                        {row.us}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}
