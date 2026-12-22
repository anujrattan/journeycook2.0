import { useState, type FormEvent } from 'react'
import { Modal } from './DeskModal'
import { Button, Field, Textarea } from './ui'

export function OutcomeDialog({
  stage,
  name,
  busy = false,
  onConfirm,
  onClose,
}: {
  stage: 'Lost' | 'Cancelled'
  name: string
  busy?: boolean
  onConfirm: (reason: string | null) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState('')

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    onConfirm(reason.trim() || null)
  }

  return (
    <Modal
      title={`Mark ${name} as ${stage}?`}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="outcome-form" variant="danger" busy={busy}>
            Move to {stage}
          </Button>
        </div>
      }
    >
      <form id="outcome-form" onSubmit={onSubmit} className="grid gap-4">
        <Field label="Reason" htmlFor="outcome-reason" hint="Optional. Only your team sees this.">
          <Textarea
            id="outcome-reason"
            rows={3}
            maxLength={500}
            value={reason}
            placeholder={stage === 'Lost' ? 'e.g. Price too high, chose another agency, postponed' : 'e.g. Change of plans, visa refused'}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      </form>
    </Modal>
  )
}
