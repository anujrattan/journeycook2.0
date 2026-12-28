import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useBusiness } from '../../lib/business'
import { packages } from '../../data/catalog'
import { destinationGroups, destinations } from '../../data/destinations'
import { POLICIES } from '../../data/policies'
import { Link, wrap } from '../portal/Link'

export function Footer() {
  const listed = packages.filter((item) => item.featured).slice(0, 5)

  const business = useBusiness()

  return (
    <footer className="bg-ink text-white">
      <div className={`${wrap} pt-20 lg:pt-24`}>
        <div className="border-b border-white/10 pb-14">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
            <span className="inline-flex shrink-0 self-start rounded-2xl bg-white px-5 py-3">
              <img src="/assets/logos/JC - No bg.png" alt="JourneyCook" width={801} height={311} className="h-14 w-auto object-contain" />
            </span>
            <p className="font-display text-4xl leading-tight lg:text-5xl">
              Holidays planned by people, <span className="italic text-[#7DD3FC]">priced in the open.</span>
            </p>
            <Link
              href="/enquire"
              className="inline-flex min-h-14 shrink-0 items-center gap-2 self-start rounded-full bg-white px-7 text-sm font-semibold text-ink transition-colors hover:bg-sand lg:ml-auto lg:self-center"
            >
              Plan my trip <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      <div className={`${wrap} grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4`}>
        {destinationGroups.map((group) => (
          <FooterColumn key={group.id} title={group.title}>
            {destinations
              .filter((place) => place.group === group.id)
              .map((place) => (
                <FooterLink key={place.slug} href={`/destinations/${place.slug}`}>
                  {place.name}
                </FooterLink>
              ))}
          </FooterColumn>
        ))}
        <FooterColumn title="Popular trips">
          {listed.map((item) => (
            <FooterLink key={item.slug} href={`/packages/${item.slug}`}>
              {item.title}
            </FooterLink>
          ))}
        </FooterColumn>
        <FooterColumn title="The desk">
          <FooterLink href="/packages">All trips</FooterLink>
          <FooterLink href="/cruises">Cruises</FooterLink>
          <FooterLink href="/destinations">All destinations</FooterLink>
          <FooterLink href="/destinations?entry=easy">Visa-free for Indians</FooterLink>
          <FooterLink href="/offers">Offers</FooterLink>
          <FooterLink href="/groups">Groups and corporate</FooterLink>
          <FooterLink href="/enquire">Ask the desk</FooterLink>
          <FooterLink href="/contact">Contact us</FooterLink>
          <FooterLink href="/trips">Your trips</FooterLink>
        </FooterColumn>
      </div>

      <div className={`${wrap} pb-10`}>
        <div className="flex flex-col gap-6 border-t border-white/10 pt-8 pb-8 lg:flex-row lg:items-start lg:justify-between">
          <address className="grid gap-x-8 gap-y-1 text-sm text-white/80 not-italic sm:grid-cols-[auto_auto] sm:justify-start">
            <span className="font-semibold text-white sm:col-span-2">{business.legalName || business.tradeName}</span>
            {business.address ? <span className="whitespace-pre-line sm:col-span-2">{business.address}</span> : null}
            {business.phone ? (
              <a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-11 items-center transition-colors hover:text-white">
                {business.phone}
              </a>
            ) : null}
            <a href={`mailto:${business.email}`} className="inline-flex min-h-11 items-center transition-colors hover:text-white">
              {business.email}
            </a>
            {business.gstin ? <span className="text-xs text-white/60 sm:col-span-2">GSTIN {business.gstin}</span> : null}
          </address>
          <ul className="flex flex-wrap gap-x-6">
            {POLICIES.map((policy) => (
              <li key={policy.id}>
                <Link href={policy.path} className="inline-flex min-h-11 items-center text-sm text-white/80 transition-colors hover:text-white">
                  {policy.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-3">
            <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={28} height={28} className="size-7 rounded-full" />
            © {new Date().getFullYear()} JourneyCook. Prices are per person, land only, on a twin share.
          </p>
          <p>Photographs from Unsplash</p>
        </div>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-xs font-semibold tracking-[0.16em] text-white/45 uppercase">{title}</h2>
      <ul className="mt-5 grid gap-2.5">{children}</ul>
    </div>
  )
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-sm text-white/80 transition-colors hover:text-white">
        {children}
      </Link>
    </li>
  )
}
