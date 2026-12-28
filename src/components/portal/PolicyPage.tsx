import type { ReactNode } from 'react'
import { useBusiness, type PublicBusiness } from '../../lib/business'
import { CANCELLATION_STEPS, POLICIES, POLICY_UPDATED, type PolicyId } from '../../data/policies'
import { Link, wrap } from './Link'

export function PolicyPage({ id }: { id: PolicyId }) {
  const business = useBusiness()
  const policy = POLICIES.find((item) => item.id === id)!
  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <div className="grid gap-10 lg:grid-cols-[14rem_minmax(0,44rem)] lg:gap-16">
        <nav aria-label="Policies" className="lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)] lg:self-start">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 lg:grid">
            {POLICIES.map((item) => (
              <li key={item.id}>
                <Link href={item.path} className={`inline-flex min-h-11 items-center text-sm ${item.id === id ? 'font-semibold text-primary underline decoration-2 underline-offset-8' : 'text-secondary hover:text-primary'}`}>
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="min-w-0">
          <h1 className="font-display text-5xl leading-[1.02] text-primary lg:text-6xl">{policy.title}</h1>
          <p className="mt-4 text-sm text-secondary">Last updated {POLICY_UPDATED}</p>
          <div className="mt-8 grid gap-9 text-base leading-relaxed text-secondary">
            {id === 'privacy' ? <Privacy business={business} /> : id === 'terms' ? <Terms business={business} /> : <Cancellation business={business} />}
            <Contact business={business} />
          </div>
        </article>
      </div>
    </div>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl text-primary sm:text-3xl">{title}</h2>
      {children}
    </section>
  )
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="grid list-disc gap-2 pl-5 marker:text-muted">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

const who = (business: PublicBusiness) => (business.legalName && business.legalName !== business.tradeName ? `${business.tradeName}, run by ${business.legalName}` : business.tradeName)

function Privacy({ business }: { business: PublicBusiness }) {
  return (
    <>
      <p>This page explains what {who(business)} collects when you ask us about a trip or travel with us, why we need it, and what you can ask us to do with it.</p>
      <Part title="What we collect">
        <List
          items={[
            'What you type in our forms: your name, email, phone number, travel dates, budget and notes.',
            'Your account: email, password (stored only in scrambled form), saved trips and preferences.',
            'Details needed to book: names, dates of birth, passport details, and copies of documents you or your group upload.',
            'Payments: the amount, date, method and reference. Card and bank login details go straight to the payment company. We never see them.',
            'How you found us: the website, link or campaign you came from and the first page you opened. This is kept in your own browser for 30 days and sent to us only when you send an enquiry or tap WhatsApp.',
            'Messages you send us on WhatsApp, by email or in your dashboard.',
          ]}
        />
      </Part>
      <Part title="Why we use it">
        <List
          items={[
            'To plan, quote, book and run your trip, and to help you while you travel.',
            'To send invoices, take payments and keep the accounts the law asks for.',
            'To answer you, and to keep our site and your account safe from misuse.',
          ]}
        />
        <p>We do not sell your details, and we do not send you marketing unless you ask for it.</p>
      </Part>
      <Part title="Who we share it with">
        <p>Only the people who need it to deliver your trip, and only the part they need:</p>
        <List
          items={[
            'Hotels, airlines, cruise lines, local operators, visa offices and insurers for your booking. Some of them are outside India.',
            'The companies that run our website, database, email and online payments.',
            'Government or police, when the law requires it.',
          ]}
        />
      </Part>
      <Part title="Cookies">
        <p>We use one cookie to keep you signed in. We do not use advertising cookies. If that changes, we will update this page first.</p>
      </Part>
      <Part title="How long we keep it">
        <p>We keep trip and payment records for as long as tax and accounting law asks. Enquiries that do not become a trip, and documents we no longer need, are removed when you ask.</p>
      </Part>
      <Part title="Your choices">
        <List
          items={[
            'Ask for a copy of what we hold about you, or for a mistake to be corrected.',
            'Ask us to delete your details, or take back your permission at any time. It is as simple as writing to us. We may have to stop work on your trip, and we keep what the law requires.',
            'Name someone who can use these rights for you if you cannot.',
            'If our answer does not settle it, complain to the Data Protection Board of India.',
          ]}
        />
        <p>For travelers under 18, a parent or guardian gives us the details and the permission.</p>
      </Part>
    </>
  )
}

function Terms({ business }: { business: PublicBusiness }) {
  return (
    <>
      <p>These terms apply when you use this website or book a trip with {who(business)}. Your written quote and invoice come first wherever they say something different.</p>
      <Part title="What we do">
        <p>We plan trips and book the parts on your behalf: hotels, transfers, activities, cruises and, when you ask, flights, visas and insurance. Each of those is provided by its own company, under its own rules.</p>
      </Part>
      <Part title="Prices">
        <List
          items={[
            'Prices on the website are starting prices per person, on a twin share, without flights unless we say so. They are a guide and not an offer.',
            'Your quote gives the full price and what it includes. It can change until you accept it and we confirm the booking, because hotel rates, fares and exchange rates move.',
            'GST, and TCS on overseas packages where it applies, are charged as the law requires and shown on your invoice.',
          ]}
        />
      </Part>
      <Part title="Booking and paying">
        <List
          items={[
            'A booking is confirmed when you accept the quote, pay the amount asked for, and we send the confirmation.',
            'The balance is due by the date on your invoice. If it is late, the suppliers may release your rooms or seats, and the cancellation terms apply.',
            'Pay only by the ways shown in your dashboard or on your invoice.',
          ]}
        />
      </Part>
      <Part title="Changes">
        <List
          items={[
            'If you want to change a confirmed trip, tell us in writing. We will try, and pass on whatever the suppliers charge.',
            'Sometimes we have to change a hotel or the order of a route. We will offer something of the same standard, or refund the difference if it is lower.',
          ]}
        />
      </Part>
      <Part title="Your part">
        <List
          items={[
            'Give names exactly as on the passport, and check your documents when we send them.',
            'Carry a passport that is valid for long enough, with the visas and vaccinations your trip needs. We help, but the decision is the embassy’s and visa fees are not refundable.',
            'We strongly suggest travel insurance that covers medical care and cancellation.',
            'Tell us before booking about any health, mobility or food needs.',
          ]}
        />
      </Part>
      <Part title="What we are responsible for">
        <p>We are responsible for planning and booking your trip with care, and for putting right what we got wrong. We are not responsible for things outside our control, such as weather, strikes, flight delays, government orders or illness, or for the acts of companies we do not run. In those cases we help you find another way and recover what the supplier will return. Nothing here takes away your rights under consumer law.</p>
      </Part>
      <Part title="Using the website">
        <p>Please do not send false enquiries, try to get into other people’s accounts, or copy our pages for another business. Photographs belong to their owners.</p>
      </Part>
      <Part title="Law">
        <p>Indian law applies. Please write to us first, because most things can be settled quickly. Otherwise the courts where our office is registered, or the consumer forum the law gives you, will decide.</p>
      </Part>
      <p>
        See also our{' '}
        <Link href="/cancellation" className="font-semibold text-navy underline underline-offset-4">
          cancellation and refund policy
        </Link>
        .
      </p>
    </>
  )
}

function Cancellation({ business }: { business: PublicBusiness }) {
  return (
    <>
      <p>Plans change. This is what happens when a trip booked with {business.tradeName} is cancelled. If your quote gives different terms, for example for a festival week, a cruise or a special fare, those apply instead.</p>
      <Part title="If you cancel">
        <p>Tell us by email or in your dashboard. The day we receive it is the day that counts.</p>
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-primary/[0.06]">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Cancellation charges by days before departure</caption>
            <thead className="text-primary">
              <tr className="border-b border-primary/10">
                <th scope="col" className="px-5 py-3 font-semibold">
                  Days before departure
                </th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">
                  Charge on the trip price
                </th>
              </tr>
            </thead>
            <tbody>
              {CANCELLATION_STEPS.map((step) => (
                <tr key={step.when} className="border-b border-primary/[0.06] last:border-b-0">
                  <th scope="row" className="px-5 py-3 font-normal">
                    {step.when}
                  </th>
                  <td className="px-5 py-3 text-right font-semibold text-primary tabular-nums">{step.charge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <List
          items={[
            'Flights, visas, insurance, permits and cruise fares follow the rules of the company that issued them, and are often not refundable.',
            'If a hotel or operator has already been paid an amount it will not return, that amount is kept even when the table shows less. We show you the breakup.',
            'Unused nights, transfers or activities, and not turning up, are not refunded.',
          ]}
        />
      </Part>
      <Part title="If we cancel">
        <p>If we cannot run your trip, you choose between a similar trip, new dates, or a full refund of what you paid us.</p>
        <p>If something outside anyone’s control stops the trip, such as a natural disaster or a border closing, we recover all we can from the suppliers and pass it on to you, or move your dates.</p>
      </Part>
      <Part title="How refunds are paid">
        <p>We send refunds to the account or card you paid from, within 7 to 14 working days of agreeing the amount. Money we are waiting for from an airline or hotel follows when they return it. You can see every refund in your dashboard.</p>
      </Part>
      <Part title="If someone cannot travel">
        <p>You can usually give a place to another person if you tell us early. The new traveler needs the right documents, and you pay any name-change charge.</p>
      </Part>
    </>
  )
}

function Contact({ business }: { business: PublicBusiness }) {
  const complaints = business.grievanceEmail || business.email
  return (
    <Part title="Talk to us">
      <address className="grid gap-1 not-italic">
        <span className="font-semibold text-primary">{business.legalName || business.tradeName}</span>
        {business.address ? <span className="whitespace-pre-line">{business.address}</span> : null}
        {business.gstin ? <span>GSTIN {business.gstin}</span> : null}
        {business.phone ? (
          <a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-11 items-center self-start font-medium text-navy hover:underline sm:min-h-0">
            {business.phone}
          </a>
        ) : null}
        <a href={`mailto:${business.email}`} className="inline-flex min-h-11 items-center self-start font-medium text-navy hover:underline sm:min-h-0">
          {business.email}
        </a>
      </address>
      <p>
        For a complaint, or anything about your personal details, write to {business.grievanceName ? `${business.grievanceName} at ` : ''}
        <a href={`mailto:${complaints}`} className="font-medium text-navy hover:underline">
          {complaints}
        </a>
        .
      </p>
    </Part>
  )
}
