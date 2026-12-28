import { ArrowLeft, LayoutTemplate, Plus, Trash2 } from 'lucide-react'
import { useDeferredValue, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { DEFAULT_TEMPLATE, INVOICE_LAYOUTS, type InvoiceContent, type InvoiceTemplate, type TemplateConfig } from '../../../shared/finance'
import { cx, shiftYmd } from '../../lib/crmFormat'
import { runFinance, type Finance, type FinanceDone } from '../../lib/financeClient'
import { draftView } from '../../lib/invoicePrint'
import { ConfirmDialog } from './DeskModal'
import { InvoicePreview } from './InvoicePreview'
import { Badge, Button, Field, Input, Notice, Panel, PanelHead, Textarea, Switch } from './ui'

const TOGGLES: { key: 'showLogo' | 'showTrip' | 'showBank' | 'showUpi' | 'showWords'; label: string }[] = [
  { key: 'showLogo', label: 'Logo' },
  { key: 'showTrip', label: 'Trip and dates' },
  { key: 'showUpi', label: 'UPI QR code' },
  { key: 'showBank', label: 'Bank details' },
  { key: 'showWords', label: 'Amount in words' },
]
const COLOURS = ['#1F5FA8', '#0E7C66', '#7A3E9D', '#B3401F', '#8A6A12', '#22252B']

/** Made-up details, so a template can be judged before there is a real invoice. */
function sample(finance: Finance, template: TemplateConfig): InvoiceContent {
  const { finance: setup } = finance.settings
  return {
    customer: { name: 'Sample Customer', email: 'customer@example.com', phone: '', address: '12 Sample Road', gstin: '', stateCode: finance.settings.business.stateCode },
    trip: { title: 'Kashmir family holiday', destination: 'Kashmir', dates: '12 Apr to 18 Apr 2027' },
    items: [
      { description: 'Travel package for 4 travelers, 6 nights', sac: setup.sac, quantity: 4, rate: 28500 },
      { description: 'Private airport transfers', sac: setup.sac, quantity: 1, rate: 4000 },
    ],
    discount: 3000,
    taxMode: setup.taxMode,
    taxRate: setup.taxRate,
    tcsRate: 0,
    template,
    templateId: null,
    seller: null,
  }
}

type Editing = { id: string | null; name: string; config: TemplateConfig; isDefault: boolean }

export function InvoiceTemplates({
  finance,
  refuse,
  onDone,
  onDirty,
}: {
  finance: Finance
  refuse: (reason: unknown, fallback: string) => string | null
  onDone: (next: FinanceDone, message: string) => void
  onDirty: (dirty: boolean) => void
}) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const standard: InvoiceTemplate = { id: '', name: 'Standard', isDefault: !finance.templates.some((item) => item.isDefault), config: DEFAULT_TEMPLATE }
  const all = [...finance.templates, ...(finance.templates.length === 0 ? [standard] : [])]

  if (editing) {
    return (
      <Editor
        finance={finance}
        start={editing}
        refuse={refuse}
        onDirty={onDirty}
        onBack={() => setEditing(null)}
        onDone={(next, message) => {
          onDone(next, message)
          setEditing(null)
        }}
      />
    )
  }
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-crm-soft">New invoices start from your default template.</p>
        <Button variant="primary" onClick={() => setEditing({ id: null, name: '', config: DEFAULT_TEMPLATE, isDefault: finance.templates.length === 0 })}>
          <Plus className="size-4" aria-hidden />
          New template
        </Button>
      </div>
      <ul className="crm-stagger mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {all.map((item) => (
          <li key={item.id || 'standard'}>
            <button type="button" onClick={() => setEditing({ id: item.id || null, name: item.name, config: item.config, isDefault: item.isDefault })} className="crm-lift block w-full cursor-pointer rounded-2xl bg-crm-panel p-3 text-left shadow-crm-card">
              <span className="pointer-events-none block h-64 overflow-hidden rounded-xl" aria-hidden>
                <Thumbnail finance={finance} config={item.config} />
              </span>
              <span className="flex items-center justify-between gap-3 px-1 pt-3 pb-1">
                <span className="truncate text-sm font-semibold">{item.name}</span>
                {item.isDefault ? <Badge tone="ok">Default</Badge> : <span className="text-[13px] text-crm-faint">{INVOICE_LAYOUTS.find((layout) => layout.id === item.config.layout)?.label}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Thumbnail({ finance, config }: { finance: Finance; config: TemplateConfig }) {
  const view = useMemo(() => draftView(sample(finance, config), finance.settings, finance.gatewayReady, { issueDate: finance.today, dueDate: shiftYmd(finance.today, 7) }), [config, finance])
  return <InvoicePreview view={view} className="shadow-none" />
}

function Editor({
  finance,
  start,
  refuse,
  onDirty,
  onBack,
  onDone,
}: {
  finance: Finance
  start: Editing
  refuse: (reason: unknown, fallback: string) => string | null
  onDirty: (dirty: boolean) => void
  onBack: () => void
  onDone: (next: FinanceDone, message: string) => void
}) {
  const [form, setForm] = useState(start)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState<'remove' | 'leave' | null>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(start)
  const set = (patch: Partial<TemplateConfig>) => setForm((current) => ({ ...current, config: { ...current.config, ...patch } }))
  const shown = useDeferredValue(form.config)
  const view = useMemo(() => draftView(sample(finance, shown), finance.settings, finance.gatewayReady, { issueDate: finance.today, dueDate: shiftYmd(finance.today, 7) }), [finance, shown])
  const tellDirty = useEffectEvent((value: boolean) => onDirty(value))

  useEffect(() => {
    tellDirty(dirty)
    return () => tellDirty(false)
  }, [dirty])

  async function run(remove: boolean) {
    setBusy(true)
    setError(null)
    try {
      const next = await runFinance(remove ? { action: 'delete_template', id: form.id! } : { action: 'save_template', id: form.id ?? undefined, name: form.name, config: form.config, isDefault: form.isDefault })
      onDone(next, remove ? 'Template removed. Invoices already made keep their look.' : 'Template saved.')
    } catch (reason: unknown) {
      setError(refuse(reason, 'The template did not save.'))
      setBusy(false)
      setAsking(null)
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => (dirty ? setAsking('leave') : onBack())} className="-ml-3">
          <ArrowLeft className="size-4" aria-hidden />
          Templates
        </Button>
        <div className="flex gap-2">
          {form.id ? (
            <Button disabled={busy} onClick={() => setAsking('remove')}>
              <Trash2 className="size-4" aria-hidden />
              Remove
            </Button>
          ) : null}
          <Button variant="primary" busy={busy} disabled={!form.name.trim() || (!dirty && form.id !== null)} onClick={() => void run(false)}>
            Save template
          </Button>
        </div>
      </div>
      {error ? (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      ) : null}
      <div className="mt-4 grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <Panel>
            <PanelHead title="Look" />
            <div className="grid gap-5 px-5 pb-5">
              <Field label="Template name" htmlFor="tpl-name">
                <Input id="tpl-name" maxLength={60} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </Field>
              <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-crm-soft">Layout</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {INVOICE_LAYOUTS.map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      aria-pressed={form.config.layout === layout.id}
                      onClick={() => set({ layout: layout.id })}
                      className={cx('cursor-pointer rounded-xl border p-3 text-left transition-colors duration-200', form.config.layout === layout.id ? 'border-crm-accent-strong bg-crm-accent-soft' : 'border-crm-line hover:bg-crm-sunken')}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <LayoutTemplate className="size-4" aria-hidden />
                        {layout.label}
                      </span>
                      <span className="mt-1 block text-xs text-crm-faint">{layout.hint}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label="Colour" htmlFor="tpl-colour">
                <div className="flex flex-wrap items-center gap-2">
                  <input id="tpl-colour" type="color" value={form.config.accent} onChange={(event) => set({ accent: event.target.value })} className="h-11 w-14 cursor-pointer rounded-lg border border-crm-control/55 bg-crm-panel p-1 sm:h-9" />
                  {COLOURS.map((colour) => (
                    <button key={colour} type="button" aria-label={`Use colour ${colour}`} aria-pressed={form.config.accent === colour} onClick={() => set({ accent: colour })} className={cx('size-11 cursor-pointer rounded-lg sm:size-9', form.config.accent === colour && 'ring-2 ring-crm-ink ring-offset-2 ring-offset-crm-panel')} style={{ backgroundColor: colour }} />
                  ))}
                </div>
              </Field>
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-crm-soft">Show</legend>
                <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
                  {TOGGLES.map((item) => (
                    <Switch key={item.key} label={item.label} checked={form.config[item.key]} onChange={(event) => set({ [item.key]: event.target.checked })} />
                  ))}
                </div>
              </fieldset>
            </div>
          </Panel>
          <Panel>
            <PanelHead title="Words" />
            <div className="grid gap-5 px-5 pb-5">
              <Field label="Notes" htmlFor="tpl-notes">
                <Textarea id="tpl-notes" rows={2} maxLength={1000} value={form.config.notes} onChange={(event) => set({ notes: event.target.value })} />
              </Field>
              <Field label="Terms" htmlFor="tpl-terms">
                <Textarea id="tpl-terms" rows={5} maxLength={2000} value={form.config.terms} onChange={(event) => set({ terms: event.target.value })} />
              </Field>
              <Field label="Footer" htmlFor="tpl-footer">
                <Input id="tpl-footer" maxLength={300} value={form.config.footer} onChange={(event) => set({ footer: event.target.value })} />
              </Field>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium sm:min-h-0">
                <input type="checkbox" className="size-4 accent-crm-accent" checked={form.isDefault} disabled={start.isDefault && start.id !== null} onChange={(event) => setForm({ ...form, isDefault: event.target.checked })} />
                Use for new invoices
              </label>
            </div>
          </Panel>
        </div>
        <div className="min-w-0 xl:sticky xl:top-24">
          <InvoicePreview view={view} />
          <p className="mt-2 text-center text-[13px] text-crm-faint">A sample invoice with your business details</p>
        </div>
      </div>
      {asking ? (
        <ConfirmDialog
          title={asking === 'remove' ? `Remove ${start.name}?` : 'Leave without saving?'}
          body={asking === 'remove' ? 'Invoices already made with it keep their look.' : 'Your changes to this template will be lost.'}
          action={asking === 'remove' ? 'Remove' : 'Leave'}
          danger
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => (asking === 'remove' ? void run(true) : onBack())}
        />
      ) : null}
    </div>
  )
}
