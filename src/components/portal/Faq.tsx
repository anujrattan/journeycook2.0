import { Plus } from 'lucide-react'
import { generalFaq, type FaqEntry } from '../../data/faq'

export function Faq({ items = generalFaq }: { items?: FaqEntry[] }) {
  return (
    <div className="grid gap-3">
      {items.map((item, index) => (
        <details key={item.q} className="group overflow-hidden rounded-[1.5rem] border border-primary/[0.07] bg-white transition-shadow open:shadow-[0_16px_40px_rgba(11,20,38,0.07)]" open={index === 0}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-left [&::-webkit-details-marker]:hidden">
            <span className="text-[15px] font-semibold leading-snug text-primary">{item.q}</span>
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sand text-accent-dark transition-transform duration-200 group-open:rotate-45"><Plus className="size-4" aria-hidden /></span>
          </summary>
          <p className="px-6 pb-6 text-[15px] leading-relaxed text-secondary">{item.a}</p>
        </details>
      ))}
    </div>
  )
}
