import { useState } from 'react'
import type { FinanceSetup } from '../../../shared/settings'
import { financialYear } from '../../../shared/finance'
import type { Finance } from '../../lib/financeClient'
import { saveSetting, type SettingsPage } from '../../lib/recordClient'
import { SettingsForm } from './SettingsDesk'
import { Badge, Field, Input, Select, SettingsGroup, Switch } from './ui'

export function FinanceSetupForm({ finance, refuse, onSaved }: { finance: Finance; refuse: (reason: unknown, fallback: string) => string | null; onSaved: (page: SettingsPage) => void }) {
  const value = finance.settings.finance
  const [form, setForm] = useState(value)
  const set = (patch: Partial<FinanceSetup>) => setForm((current) => ({ ...current, ...patch }))
  const text = (key: 'bankName' | 'accountName' | 'accountNumber' | 'ifsc' | 'upiId', label: string, max: number, hint?: string) => (
    <Field label={label} htmlFor={`setup-${key}`} hint={hint}>
      <Input id={`setup-${key}`} maxLength={max} autoComplete="off" value={form[key]} onChange={(event) => set({ [key]: event.target.value })} />
    </Field>
  )

  return (
    <div className="mt-8">
      <SettingsForm
        dirty={JSON.stringify(form) !== JSON.stringify(value)}
        refuse={refuse}
        save={async () => {
          const page = await saveSetting('finance', form)
          setForm(page.settings.finance)
          onSaved(page)
        }}
      >
        <SettingsGroup title="UPI and bank" hint="Shown to customers on their trip and on invoices while Razorpay is off.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {text('upiId', 'UPI ID', 130, 'Customers get a QR code with the amount filled in.')}
            {text('accountName', 'Account name', 120)}
            {text('bankName', 'Bank', 80)}
            {text('accountNumber', 'Account number', 34)}
            {text('ifsc', 'IFSC', 11)}
          </div>
        </SettingsGroup>
        <SettingsGroup title="Online payments" hint="Through Razorpay. A paid amount is added to the trip on its own." badge={!finance.gatewayReady ? <Badge tone="warn">Needs Razorpay keys</Badge> : finance.gatewayTest ? <Badge tone="warn">Test mode</Badge> : !finance.webhookReady ? <Badge tone="warn">Needs webhook secret</Badge> : <Badge tone="ok">Connected</Badge>}>
          <Switch
            label="Let customers pay on the website"
            hint={finance.gatewayReady ? 'By card, UPI or net banking. While this is on, customers are not shown your UPI ID or bank account, so every payment can be matched.' : 'The keys are added in the hosting settings, not here. Until then customers see your UPI and bank details.'}
            checked={form.payOnline}
            onChange={(event) => set({ payOnline: event.target.checked })}
          />
        </SettingsGroup>
        <SettingsGroup title="New invoices" hint="What each new invoice starts with. You can change it on the invoice.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Number starts with" htmlFor="setup-prefix" hint={`The next ones look like ${form.invoicePrefix.toUpperCase()}${financialYear(finance.today)}/0001.`}>
              <Input id="setup-prefix" maxLength={6} value={form.invoicePrefix} onChange={(event) => set({ invoicePrefix: event.target.value })} />
            </Field>
            <Field label="Days to pay" htmlFor="setup-days">
              <Input id="setup-days" type="number" min={0} max={365} required value={Number.isNaN(form.dueDays) ? '' : form.dueDays} onChange={(event) => set({ dueDays: event.target.valueAsNumber })} className="tabular-nums" />
            </Field>
            <Field label="GST (%)" htmlFor="setup-rate" hint={finance.settings.business.gstin ? 'Tour packages are often 5%. Confirm with your accountant.' : 'Used once a GSTIN is added in Settings.'}>
              <Input id="setup-rate" type="number" min={0} max={40} step="any" required value={Number.isNaN(form.taxRate) ? '' : form.taxRate} onChange={(event) => set({ taxRate: event.target.valueAsNumber })} className="tabular-nums" />
            </Field>
            <Field label="Prices you type" htmlFor="setup-mode">
              <Select id="setup-mode" value={form.taxMode} onChange={(event) => set({ taxMode: event.target.value === 'exclusive' ? 'exclusive' : 'inclusive' })}>
                <option value="inclusive">Include GST</option>
                <option value="exclusive">GST is added on top</option>
              </Select>
            </Field>
            <Field label="SAC code" htmlFor="setup-sac" hint="998555 is for tour operator services.">
              <Input id="setup-sac" maxLength={8} value={form.sac} onChange={(event) => set({ sac: event.target.value })} />
            </Field>
          </div>
        </SettingsGroup>
      </SettingsForm>
    </div>
  )
}
