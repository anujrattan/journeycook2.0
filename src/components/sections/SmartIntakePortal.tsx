import { AnimatePresence, motion } from 'framer-motion'
import { Check, Clock, ShieldCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { architectureTypes } from '../../data/content'
import {
  architectureHints,
  getBudgetRanges,
  getTravelProfile,
  showsCorporateContact,
} from '../../data/intakeFormConfig'
import { submitLead } from '../../lib/submitLead'
import type { ArchitectureType, IntakeFormData } from '../../types'
import { FadeIn } from '../ui/FadeIn'

const emptyTripFields = {
  destination: '',
  peopleCount: '',
  primaryObjective: '',
  complianceRequirements: '',
  budget: '',
  destinationPreference: '',
  travelPartySize: '',
  accommodationTier: '',
  luxuryRequirements: '',
}

const initialFormData: IntakeFormData = {
  architecture: null,
  destination: '',
  peopleCount: '',
  primaryObjective: '',
  complianceRequirements: '',
  budget: '',
  destinationPreference: '',
  travelPartySize: '',
  accommodationTier: '',
  luxuryRequirements: '',
  firstName: '',
  lastName: '',
  company: '',
  designation: '',
  email: '',
  phone: '',
  message: '',
  whatsappSame: false,
}

const inputCls =
  'w-full border-b border-brand/15 bg-transparent py-3 text-sm text-primary placeholder:text-secondary/35 focus:border-brand/50 focus:outline-none transition-colors duration-200'

const labelCls = 'mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-secondary/80'

const trustPoints = [
  { icon: Clock, text: 'Quote delivered within 6 hours' },
  { icon: ShieldCheck, text: 'Information reviewed exclusively by our strategy team' },
  { icon: Users, text: 'Dedicated account manager assigned on submission' },
]

export function SmartIntakePortal() {
  const [step, setStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [formData, setFormData] = useState<IntakeFormData>(initialFormData)

  const update = <K extends keyof IntakeFormData>(k: K, v: IntakeFormData[K]) =>
    setFormData((p) => ({ ...p, [k]: v }))

  const profile = getTravelProfile(formData.architecture)
  const budgetRanges = getBudgetRanges(profile)
  const isPersonal = profile === 'personal'
  const needsCorporateContact = showsCorporateContact(profile)

  const selectArch = (type: ArchitectureType) => {
    setFormData((p) => ({
      ...p,
      ...emptyTripFields,
      architecture: type,
    }))
    setStep(2)
  }

  const canStep2 = isPersonal
    ? !!(
        formData.destinationPreference.trim() &&
        formData.travelPartySize.trim() &&
        formData.budget
      )
    : profile
      ? !!(formData.destination.trim() && formData.peopleCount.trim() && formData.budget)
      : false

  const canSubmit =
    !!(
      formData.firstName.trim() &&
      formData.lastName.trim() &&
      formData.email.trim() &&
      formData.phone.trim()
    ) && (needsCorporateContact ? !!formData.company.trim() : true)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || submitting) return

    setSubmitting(true)
    setSubmitError(null)

    const result = await submitLead(formData)

    setSubmitting(false)
    if (result.ok) {
      setSubmitted(true)
    } else {
      setSubmitError(result.error)
    }
  }

  const steps = ['Program Type', 'Travel Details', 'Contact']

  return (
    <section id="intake" className="scroll-mt-24 bg-surface py-28 lg:py-36">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        {/* Header */}
        <FadeIn>
          <div className="max-w-2xl">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-bronze">
              — Digital Intake Protocol
            </p>
            <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-primary lg:text-5xl">
              Initiate Your{' '}
              <em style={{ fontStyle: 'italic' }}>Travel Quote.</em>
            </h2>
          </div>
        </FadeIn>

        <div className="section-divider mt-12 mb-14" aria-hidden />

        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-16 xl:gap-24">

          {/* Left editorial sidebar */}
          <FadeIn>
            <div className="lg:pt-3">
              <p className="text-[14px] leading-[1.8] text-secondary">
                Share your requirements with us. Our strategy team reviews every
                submission personally and responds with a precise, execution-ready
                quote — not a template.
              </p>

              <div className="mt-10 space-y-6">
                {trustPoints.map(({ icon: Icon, text }) => (
                  <div key={text} className="flex items-start gap-4">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border border-bronze/25 bg-bronze/[0.07]">
                      <Icon className="h-3.5 w-3.5 text-bronze/80" />
                    </div>
                    <p className="text-[13px] leading-relaxed text-secondary/80">{text}</p>
                  </div>
                ))}
              </div>

              {/* Editorial quote */}
              <div className="mt-12 border-l-2 border-bronze/30 pl-5">
                <p className="font-display text-lg italic text-primary/80 leading-relaxed">
                  "Clear, detailed quotes — not generic templates."
                </p>
                <p className="mt-3 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-secondary/75">
                  — JourneyCook Strategy Team
                </p>
              </div>
            </div>
          </FadeIn>

          {/* Right — multi-step form */}
          <FadeIn delay={0.15}>
            {/* Step indicator */}
            <div className="mb-8 flex items-center gap-0">
              {steps.map((label, i) => {
                const s = i + 1
                const isActive = step === s
                const isDone = step > s
                return (
                  <div key={label} className="flex items-center">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-7 w-7 items-center justify-center font-mono text-[10px] transition-all duration-300 ${
                        isDone
                          ? 'bg-navy text-white'
                          : isActive
                            ? 'border border-navy text-navy'
                            : 'border border-black/15 text-muted'
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5" /> : s}
                      </div>
                      <span
                        className={`hidden font-mono text-[11px] font-medium uppercase tracking-[0.12em] sm:inline ${
                          isActive ? 'text-primary' : 'text-secondary/40'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                    {i < steps.length - 1 && (
                      <div className={`mx-3 h-px w-8 sm:w-12 ${step > s ? 'bg-navy/50' : 'bg-black/10'}`} />
                    )}
                  </div>
                )
              })}
            </div>

            <div className="border border-subtle bg-card p-7 sm:p-10 card-shadow">
              {submitted ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center py-12 text-center"
                >
                  <div className="flex h-14 w-14 items-center justify-center border border-emerald/30 bg-emerald/10">
                    <Check className="h-6 w-6 text-emerald" />
                  </div>
                  <h3 className="mt-6 font-display text-2xl text-primary">
                    Quote Request Received
                  </h3>
                  <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-secondary">
                    Our strategy team will review your submission and deliver initial
                    recommendations within 6 hours.
                  </p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <AnimatePresence mode="wait">

                    {/* Step 1: Architecture */}
                    {step === 1 && (
                      <motion.div
                        key="s1"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.28 }}
                      >
                        <p className="mb-2 font-mono text-[12px] font-medium uppercase tracking-[0.15em] text-bronze">
                          What are you planning?
                        </p>
                        <p className="mb-6 text-[13px] text-secondary/80">
                          Pick one — we’ll only ask questions that apply to your trip.
                        </p>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {architectureTypes.map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => selectArch(type)}
                              className={`group flex flex-col gap-1.5 border px-5 py-4 text-left transition-all duration-250 ${
                                formData.architecture === type
                                  ? 'border-bronze/60 bg-bronze/[0.08] text-primary'
                                  : 'border-brand/[0.10] text-secondary hover:border-brand/25 hover:text-primary'
                              }`}
                            >
                              <span className="text-sm font-medium">{type}</span>
                              <span className="text-[12px] leading-snug text-secondary/70 group-hover:text-secondary">
                                {architectureHints[type]}
                              </span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {/* Step 2: Details */}
                    {step === 2 && (
                      <motion.div
                        key="s2"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.28 }}
                        className="space-y-6"
                      >
                        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.15em] text-bronze">
                          {formData.architecture} — Details
                        </p>

                        {isPersonal && (
                          <>
                            <div>
                              <label htmlFor="dest-pref" className={labelCls}>
                                Where would you like to go?
                              </label>
                              <input
                                id="dest-pref"
                                type="text"
                                value={formData.destinationPreference}
                                onChange={(e) =>
                                  update('destinationPreference', e.target.value)
                                }
                                className={inputCls}
                                placeholder="e.g. Maldives, Europe, or open to ideas"
                              />
                            </div>
                            <div>
                              <label htmlFor="party-size" className={labelCls}>
                                How many travelers?
                              </label>
                              <input
                                id="party-size"
                                type="text"
                                value={formData.travelPartySize}
                                onChange={(e) => update('travelPartySize', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. 2 adults, family of 4"
                              />
                            </div>
                            <div>
                              <label htmlFor="purpose-personal" className={labelCls}>
                                Purpose of travel{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="purpose-personal"
                                type="text"
                                value={formData.primaryObjective}
                                onChange={(e) => update('primaryObjective', e.target.value)}
                                className={inputCls}
                                placeholder="Honeymoon, anniversary, family holiday"
                              />
                            </div>
                            <div>
                              <label htmlFor="accommodation" className={labelCls}>
                                Preferred stay style{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="accommodation"
                                type="text"
                                value={formData.accommodationTier}
                                onChange={(e) =>
                                  update('accommodationTier', e.target.value)
                                }
                                className={inputCls}
                                placeholder="Boutique hotel, resort, private villa"
                              />
                            </div>
                          </>
                        )}

                        {profile === 'corporate_mice' && (
                          <>
                            <div>
                              <label htmlFor="destination" className={labelCls}>
                                Destination
                              </label>
                              <input
                                id="destination"
                                type="text"
                                value={formData.destination}
                                onChange={(e) => update('destination', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Dubai, Singapore, or open to suggestions"
                              />
                            </div>
                            <div>
                              <label htmlFor="people-count" className={labelCls}>
                                Expected attendees
                              </label>
                              <input
                                id="people-count"
                                type="text"
                                value={formData.peopleCount}
                                onChange={(e) => update('peopleCount', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. 200–500 people"
                              />
                            </div>
                            <div>
                              <label htmlFor="purpose-mice" className={labelCls}>
                                Purpose of travel{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="purpose-mice"
                                type="text"
                                value={formData.primaryObjective}
                                onChange={(e) => update('primaryObjective', e.target.value)}
                                className={inputCls}
                                placeholder="Dealer meet, annual conference, awards event"
                              />
                            </div>
                            <div>
                              <label htmlFor="compliance" className={labelCls}>
                                Compliance or approvals{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="compliance"
                                type="text"
                                value={formData.complianceRequirements}
                                onChange={(e) =>
                                  update('complianceRequirements', e.target.value)
                                }
                                className={inputCls}
                                placeholder="Only if your organisation needs formal sign-offs"
                              />
                            </div>
                          </>
                        )}

                        {profile === 'corporate' && (
                          <>
                            <div>
                              <label htmlFor="destination" className={labelCls}>
                                Destination
                              </label>
                              <input
                                id="destination"
                                type="text"
                                value={formData.destination}
                                onChange={(e) => update('destination', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Lonavala, Singapore, or flexible"
                              />
                            </div>
                            <div>
                              <label htmlFor="people-count" className={labelCls}>
                                Team size
                              </label>
                              <input
                                id="people-count"
                                type="text"
                                value={formData.peopleCount}
                                onChange={(e) => update('peopleCount', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. 35 executives"
                              />
                            </div>
                            <div>
                              <label htmlFor="purpose-offsite" className={labelCls}>
                                Purpose of travel{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="purpose-offsite"
                                type="text"
                                value={formData.primaryObjective}
                                onChange={(e) => update('primaryObjective', e.target.value)}
                                className={inputCls}
                                placeholder="Leadership offsite, strategy planning, team bonding"
                              />
                            </div>
                          </>
                        )}

                        {profile === 'group' && (
                          <>
                            <div>
                              <label htmlFor="destination" className={labelCls}>
                                Destination
                              </label>
                              <input
                                id="destination"
                                type="text"
                                value={formData.destination}
                                onChange={(e) => update('destination', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Greece, Thailand, or suggest for us"
                              />
                            </div>
                            <div>
                              <label htmlFor="people-count" className={labelCls}>
                                Group size
                              </label>
                              <input
                                id="people-count"
                                type="text"
                                value={formData.peopleCount}
                                onChange={(e) => update('peopleCount', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. 10–20 friends or family"
                              />
                            </div>
                            <div>
                              <label htmlFor="purpose-group" className={labelCls}>
                                Purpose of travel{' '}
                                <span className="text-secondary/50">(optional)</span>
                              </label>
                              <input
                                id="purpose-group"
                                type="text"
                                value={formData.primaryObjective}
                                onChange={(e) => update('primaryObjective', e.target.value)}
                                className={inputCls}
                                placeholder="Reunion, milestone trip, friends getaway"
                              />
                            </div>
                          </>
                        )}

                        <div>
                          <label className={labelCls}>
                            Estimated budget
                            {!needsCorporateContact && (
                              <span className="ml-1 font-normal normal-case text-secondary/50">
                                (per trip)
                              </span>
                            )}
                          </label>
                          <div
                            className={`mt-2 grid gap-2 ${
                              budgetRanges.length === 5
                                ? 'grid-cols-2 sm:grid-cols-3'
                                : 'grid-cols-2 sm:grid-cols-4'
                            }`}
                          >
                            {budgetRanges.map((range) => (
                              <button
                                key={range}
                                type="button"
                                onClick={() => update('budget', range)}
                                className={`border py-2.5 font-mono text-[12px] font-medium uppercase tracking-wider transition-all duration-200 ${
                                  formData.budget === range
                                    ? 'border-bronze/60 bg-bronze/[0.08] text-bronze'
                                    : 'border-brand/[0.10] text-secondary/60 hover:border-brand/25 hover:text-secondary'
                                }`}
                              >
                                {range}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex gap-3 pt-3">
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="border border-black/12 px-6 py-3 text-sm text-secondary transition-colors hover:border-navy/30 hover:text-primary"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            disabled={!canStep2}
                            onClick={() => setStep(3)}
                            className="bg-navy px-6 py-3 font-mono text-[11px] uppercase tracking-[0.15em] text-white transition-colors hover:bg-navy-light disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Continue →
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 3: Contact */}
                    {step === 3 && (
                      <motion.div
                        key="s3"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.28 }}
                        className="space-y-6"
                      >
                        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.15em] text-bronze">
                          Your contact details
                        </p>
                        <p className="mb-2 text-[13px] text-secondary/80">
                          {needsCorporateContact
                            ? 'We’ll reach you at work to share your quote.'
                            : 'We’ll call or email you with your personalised quote.'}
                        </p>

                        <div className="grid gap-6 sm:grid-cols-2">
                          <div>
                            <label htmlFor="first-name" className={labelCls}>First name</label>
                            <input
                              id="first-name"
                              type="text"
                              required
                              autoComplete="given-name"
                              value={formData.firstName}
                              onChange={(e) => update('firstName', e.target.value)}
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label htmlFor="last-name" className={labelCls}>Last name</label>
                            <input
                              id="last-name"
                              type="text"
                              required
                              autoComplete="family-name"
                              value={formData.lastName}
                              onChange={(e) => update('lastName', e.target.value)}
                              className={inputCls}
                            />
                          </div>
                          {needsCorporateContact && (
                            <>
                              <div>
                                <label htmlFor="company" className={labelCls}>
                                  Organisation / company
                                </label>
                                <input
                                  id="company"
                                  type="text"
                                  required
                                  value={formData.company}
                                  onChange={(e) => update('company', e.target.value)}
                                  className={inputCls}
                                  placeholder="Your employer or organising company"
                                />
                              </div>
                              <div>
                                <label htmlFor="designation" className={labelCls}>
                                  Your role{' '}
                                  <span className="text-secondary/50">(optional)</span>
                                </label>
                                <input
                                  id="designation"
                                  type="text"
                                  value={formData.designation}
                                  onChange={(e) => update('designation', e.target.value)}
                                  className={inputCls}
                                  placeholder="e.g. HR Head, Events Manager"
                                />
                              </div>
                            </>
                          )}
                          <div className={needsCorporateContact ? '' : 'sm:col-span-2'}>
                            <label htmlFor="email" className={labelCls}>
                              {needsCorporateContact ? 'Work email' : 'Email'}
                            </label>
                            <input
                              id="email"
                              type="email"
                              required
                              autoComplete="email"
                              value={formData.email}
                              onChange={(e) => update('email', e.target.value)}
                              className={inputCls}
                              placeholder={
                                needsCorporateContact
                                  ? 'you@company.com'
                                  : 'your@email.com'
                              }
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label htmlFor="phone" className={labelCls}>Phone Number</label>
                            <input
                              id="phone"
                              type="tel"
                              required
                              autoComplete="tel"
                              value={formData.phone}
                              onChange={(e) => update('phone', e.target.value)}
                              className={inputCls}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="flex cursor-pointer items-start gap-3 pt-1">
                              <input
                                type="checkbox"
                                checked={formData.whatsappSame}
                                onChange={(e) => update('whatsappSame', e.target.checked)}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-black/20 text-navy focus:ring-navy/30"
                              />
                              <span className="text-[13px] leading-relaxed text-secondary">
                                My WhatsApp number is the same as my phone number
                              </span>
                            </label>
                          </div>
                          <div className="sm:col-span-2">
                            <label htmlFor="message" className={labelCls}>
                              Comments <span className="text-secondary/50">(optional)</span>
                            </label>
                            <textarea
                              id="message"
                              rows={4}
                              value={formData.message}
                              onChange={(e) => update('message', e.target.value)}
                              placeholder="Dates, preferences, special requests — anything that helps"
                              className={`${inputCls} resize-y min-h-[5rem] border-b`}
                            />
                          </div>
                        </div>

                        {submitError && (
                          <p className="text-[13px] text-rose-700" role="alert">
                            {submitError}
                          </p>
                        )}

                        <div className="flex gap-3 pt-3">
                          <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="border border-black/12 px-6 py-3 text-sm text-secondary transition-colors hover:border-navy/30 hover:text-primary"
                          >
                            Back
                          </button>
                          <button
                            type="submit"
                            disabled={!canSubmit || submitting}
                            className="bg-navy px-7 py-3 font-mono text-[11px] uppercase tracking-[0.15em] text-white transition-colors hover:bg-navy-light disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {submitting ? 'Submitting…' : 'Request Travel Quote →'}
                          </button>
                        </div>

                        <p className="text-[11px] leading-relaxed text-secondary/50">
                          Your information is confidential and reviewed exclusively by the
                          JourneyCook strategy team. Initial recommendations shared within 6 hours.
                        </p>
                      </motion.div>
                    )}

                  </AnimatePresence>
                </form>
              )}
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
