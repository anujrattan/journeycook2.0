import { ArchiveRestore, Trash2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import type { CrmLead } from '../../../shared/crm'
import { STATES, type BusinessDetails, type DeskRules } from '../../../shared/settings'
import { cx, formatStamp, fullName, tripName } from '../../lib/crmFormat'
import { say } from '../../lib/deskToast'
import { changeRecord, fetchDeleted, fetchSettings, saveSetting, type SettingsPage } from '../../lib/recordClient'
import { Button, EmptyState, Field, Input, Notice, PageHead, Panel, PanelHead, Segmented, Select, SettingsGroup, Skeleton, Switch, Textarea } from './ui'

type Refuse = (reason: unknown, fallback: string) => string | null
const VIEWS = [
  { id: 'business', label: 'Business' },
  { id: 'rules', label: 'Replies and archive' },
  { id: 'deleted', label: 'Deleted' },
] as const
type View = (typeof VIEWS)[number]['id']

export function SettingsDesk({
  view: asked,
  refuse,
  onView,
  onRules,
  onRestored,
}: {
  view: string
  refuse: Refuse
  onView: (view: string) => void
  onRules: (rules: DeskRules) => void
  onRestored: (lead: CrmLead) => void
}) {
  const view: View = VIEWS.find((item) => item.id === asked)?.id ?? 'business'
  const [page, setPage] = useState<SettingsPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const failed = useEffectEvent((reason: unknown) => setError(refuse(reason, 'Settings could not be loaded.')))

  useEffect(() => {
    let gone = false
    fetchSettings()
      .then((next) => {
        if (!gone) setPage(next)
      })
      .catch((reason: unknown) => {
        if (!gone) failed(reason)
      })
    return () => {
      gone = true
    }
  }, [])

  return (
    <>
      <PageHead page="settings" title="Settings">
        <Segmented tabs label="Settings" value={view} options={VIEWS} onChange={(id) => onView(id === 'business' ? '' : id)} className="max-w-full overflow-x-auto" />
      </PageHead>
      <div className="mt-8">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {view === 'deleted' ? (
          <Deleted refuse={refuse} onRestored={onRestored} />
        ) : page === null ? (
          error ? null : (
            <div role="status" aria-label="Loading settings">
              <Skeleton className="h-96" />
            </div>
          )
        ) : view === 'business' ? (
          <Business value={page.settings.business} refuse={refuse} onSaved={setPage} />
        ) : (
          <Rules
            value={page.settings.desk}
            refuse={refuse}
            onSaved={(next) => {
              setPage(next)
              onRules(next.settings.desk)
            }}
          />
        )}
      </div>
    </>
  )
}

/** The save bar and messages every settings form shares. */
export function SettingsForm({ dirty, save, refuse, children }: { dirty: boolean; save: () => Promise<void>; refuse: Refuse; children: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await save()
      say('Settings saved.')
    } catch (reason: unknown) {
      setError(refuse(reason, 'The settings did not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="crm-stagger grid gap-8">
      {children}
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <div className={cx('flex items-center justify-end gap-4 justify-self-end rounded-2xl p-2 transition-[background-color,box-shadow] duration-200', dirty && 'sticky bottom-28 z-10 bg-crm-panel pl-5 shadow-crm-float lg:bottom-6')}>
        <p role="status" className="text-sm font-medium text-crm-soft empty:hidden">
          {dirty ? 'Unsaved changes' : ''}
        </p>
        <Button type="submit" variant="primary" busy={busy} disabled={!dirty}>
          Save changes
        </Button>
      </div>
    </form>
  )
}

function Business({ value, refuse, onSaved }: { value: BusinessDetails; refuse: Refuse; onSaved: (page: SettingsPage) => void }) {
  const [form, setForm] = useState(value)
  const set = (patch: Partial<BusinessDetails>) => setForm((current) => ({ ...current, ...patch }))
  const text = (key: keyof BusinessDetails, label: string, extra: { hint?: string; type?: string; max?: number; className?: string } = {}) => (
    <Field label={label} htmlFor={`biz-${key}`} hint={extra.hint} className={extra.className}>
      <Input id={`biz-${key}`} type={extra.type ?? 'text'} maxLength={extra.max ?? 120} value={form[key]} onChange={(event) => set({ [key]: event.target.value })} />
    </Field>
  )

  return (
    <SettingsForm
      dirty={JSON.stringify(form) !== JSON.stringify(value)}
      refuse={refuse}
      save={async () => {
        const next = await saveSetting('business', form)
        setForm(next.settings.business)
        onSaved(next)
      }}
    >
      <SettingsGroup title="Business details" hint="Shown on invoices, in the website footer and on the policy pages.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {text('tradeName', 'Business name')}
          {text('legalName', 'Registered name', { hint: 'As on your registration or GST certificate.' })}
          <Field label="Registered address" htmlFor="biz-address" className="sm:col-span-2">
            <Textarea id="biz-address" rows={3} maxLength={400} value={form.address} onChange={(event) => set({ address: event.target.value })} />
          </Field>
          <Field label="State" htmlFor="biz-state" hint="Decides CGST and SGST, or IGST.">
            <Select id="biz-state" value={form.stateCode} onChange={(event) => set({ stateCode: event.target.value })}>
              <option value="">Choose a state</option>
              {STATES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </Select>
          </Field>
          {text('gstin', 'GSTIN', { max: 20, hint: 'Leave empty if you are not registered. Then no GST is charged.' })}
          {text('pan', 'PAN', { max: 12, hint: 'Optional. Printed on invoices only.' })}
        </div>
      </SettingsGroup>
      <SettingsGroup title="Contact" hint="How customers reach you, and who answers a complaint.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {text('phone', 'Phone', { type: 'tel', max: 40 })}
          {text('email', 'Email', { type: 'email', max: 180 })}
          {text('grievanceName', 'Person for complaints', { hint: 'Named on the privacy and terms pages.' })}
          {text('grievanceEmail', 'Email for complaints', { type: 'email', max: 180, hint: 'Uses the main email when empty.' })}
        </div>
      </SettingsGroup>
    </SettingsForm>
  )
}

function Rules({ value, refuse, onSaved }: { value: DeskRules; refuse: Refuse; onSaved: (page: SettingsPage) => void }) {
  const [form, setForm] = useState(value)
  const number = (key: Exclude<keyof DeskRules, 'archiveOn'>, label: string, unit: string, hint?: string) => (
    <Field label={label} htmlFor={`rule-${key}`} hint={hint}>
      <div className="flex items-center gap-2">
        <Input
          id={`rule-${key}`}
          type="number"
          inputMode="numeric"
          min={key === 'warnHours' ? 0 : 1}
          required
          className="w-28! tabular-nums"
          disabled={key.startsWith('archive') && !form.archiveOn}
          value={Number.isNaN(form[key]) ? '' : form[key]}
          onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.valueAsNumber }))}
        />
        <span className="text-sm text-crm-soft">{unit}</span>
      </div>
    </Field>
  )

  return (
    <SettingsForm
      dirty={JSON.stringify(form) !== JSON.stringify(value)}
      refuse={refuse}
      save={async () => {
        const next = await saveSetting('desk', form)
        setForm(next.settings.desk)
        onSaved(next)
      }}
    >
      <SettingsGroup title="Reply time" hint="For new website enquiries. The clock stops when the stage moves on from New.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {number('replyHours', 'Reply within', 'hours', 'The website promises 6 hours.')}
          {number('warnHours', 'Show as due soon after', 'hours')}
        </div>
      </SettingsGroup>
      <SettingsGroup title="Archive" hint="Quiet records leave the lists on their own. They stay searchable, and any new activity brings them back.">
        <div className="grid gap-6">
          <Switch label="Archive quiet records automatically" checked={form.archiveOn} onChange={(event) => setForm((current) => ({ ...current, archiveOn: event.target.checked }))} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {number('archiveLostDays', 'Lost or cancelled', 'days', 'After the last change.')}
            {number('archiveCompletedDays', 'Completed and paid', 'days', 'After the trip ended.')}
            {number('archiveQuietDays', 'Untouched enquiries', 'days', 'With no follow-up planned.')}
          </div>
        </div>
      </SettingsGroup>
    </SettingsForm>
  )
}

function Deleted({ refuse, onRestored }: { refuse: Refuse; onRestored: (lead: CrmLead) => void }) {
  const [leads, setLeads] = useState<CrmLead[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const failed = useEffectEvent((reason: unknown) => setError(refuse(reason, 'Deleted records could not be loaded.')))

  useEffect(() => {
    let gone = false
    fetchDeleted()
      .then((next) => {
        if (!gone) setLeads(next)
      })
      .catch((reason: unknown) => {
        if (!gone) failed(reason)
      })
    return () => {
      gone = true
    }
  }, [])

  async function restore(lead: CrmLead) {
    setBusy(lead.id)
    setError(null)
    try {
      onRestored(await changeRecord(lead.id, 'restore'))
      say(`${fullName(lead)} is back in the CRM.`)
      setLeads((current) => (current ?? []).filter((item) => item.id !== lead.id))
    } catch (reason: unknown) {
      setError(refuse(reason, 'The record could not be restored.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-4">
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {leads === null ? (
        error ? null : (
          <div role="status" aria-label="Loading deleted records">
            <Skeleton className="h-60" />
          </div>
        )
      ) : (
        <Panel className="crm-in">
          {leads.length === 0 ? (
            <EmptyState icon={<Trash2 aria-hidden />} title="Nothing has been deleted" body="Deleted enquiries and trips are kept here, so they can be brought back." />
          ) : (
            <>
              <PanelHead title="Deleted records" hint="Hidden everywhere else, including from the customer." count={leads.length} />
              <ul className="px-5 pb-3">
                {leads.map((lead) => (
                  <li key={lead.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-crm-line py-3.5 last:border-b-0">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{fullName(lead)}</span>
                      <span className="block truncate text-[13px] text-crm-faint">
                        {tripName(lead)} · Deleted {lead.deletedAt ? formatStamp(lead.deletedAt) : ''}
                        {lead.deletedBy ? ` by ${lead.deletedBy}` : ''}
                      </span>
                    </span>
                    <Button busy={busy === lead.id} disabled={busy !== null} onClick={() => void restore(lead)}>
                      <ArchiveRestore className="size-4" aria-hidden />
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      )}
    </div>
  )
}
