import { Download, Eye, EyeOff, FileText, Pencil, Trash2, Upload, X } from 'lucide-react'
import { useState } from 'react'
import { DOCUMENT_GROUPS, DOCUMENT_KINDS, guessDocumentKind, type DocumentKind, type Journey, type JourneyDocument } from '../../../shared/journey'
import { cx, formatStamp } from '../../lib/crmFormat'
import { ConfirmDialog } from './DeskModal'
import { Badge, Button, IconButton, Input, Panel, PanelHead, Select, Switch } from './ui'

const MOST = 8 * 1024 * 1024
const TYPES = 'application/pdf,image/jpeg,image/png,image/webp'

type Waiting = { key: string; file: File; kind: DocumentKind; shared: boolean }

/** A trip's files. Each one is shared with the customer, or kept back, on its own. */
export function TripDocuments({
  leadId,
  journey,
  customer,
  pending,
  onUpload,
  onShare,
  onNote,
  onDelete,
}: {
  leadId: string
  journey: Journey
  customer: string
  pending: boolean
  /** `also` is how many files of this batch were shared already, so the customer gets one email instead of many. */
  onUpload: (file: File, kind: DocumentKind, shared: boolean, email: { send: boolean; also: number }) => Promise<boolean>
  onShare: (document: JourneyDocument, shared: boolean) => void
  onNote: (document: JourneyDocument, note: string) => Promise<boolean>
  onDelete: (document: JourneyDocument) => Promise<boolean>
}) {
  const [queue, setQueue] = useState<Waiting[]>([])
  const [skipped, setSkipped] = useState<string | null>(null)
  const [removing, setRemoving] = useState<JourneyDocument | null>(null)
  const [over, setOver] = useState(false)
  const kept = journey.documents.filter((document) => !document.shared).length
  const first = customer.split(' ')[0]

  function pick(files: FileList | null) {
    const list = [...(files ?? [])]
    const good = list.filter((file) => TYPES.split(',').includes(file.type) && file.size > 0 && file.size <= MOST)
    const bad = list.filter((file) => !good.includes(file)).map((file) => file.name)
    setSkipped(bad.length > 0 ? `${bad.join(', ')} could not be added. Use a PDF, JPEG, PNG or WebP under 8 MB.` : null)
    setQueue((current) => [...current, ...good.map((file) => ({ key: crypto.randomUUID(), file, kind: guessDocumentKind(file.name), shared: true }))])
  }

  const change = (key: string, next: Partial<Waiting>) => setQueue((current) => current.map((item) => (item.key === key ? { ...item, ...next } : item)))

  async function send() {
    const batch = queue
    setSkipped(null)
    const lastShared = batch.findLast((item) => item.shared)
    let also = 0
    for (const item of batch) {
      const ok = await onUpload(item.file, item.kind, item.shared, { send: item === lastShared, also: item === lastShared ? also : 0 })
      // What is already up leaves the list, so trying again never adds it twice.
      if (!ok) return
      if (item.shared) also += 1
      setQueue((current) => current.filter((other) => other.key !== item.key))
    }
  }

  return (
    <Panel>
      <PanelHead title="Documents" count={journey.documents.length || undefined} hint={kept > 0 ? `${kept} kept back. Only your team can see ${kept === 1 ? 'it' : 'those'}.` : undefined} />
      {journey.documents.length > 0 ? (
        <ul className="border-b border-crm-line/70">
          {journey.documents.map((document) => (
            <Row key={document.id} leadId={leadId} document={document} first={first} pending={pending} onShare={onShare} onNote={onNote} onRemove={() => setRemoving(document)} />
          ))}
        </ul>
      ) : null}

      <div className="grid gap-4 p-5">
        <label
          onDragOver={(event) => {
            event.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setOver(false)
            if (!pending) pick(event.dataTransfer.files)
          }}
          className={cx(
            'flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed px-4 text-center text-sm transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-crm-accent has-disabled:cursor-default has-disabled:opacity-60',
            over ? 'border-crm-accent bg-crm-accent-soft text-crm-accent-strong' : 'border-crm-control text-crm-soft hover:border-crm-accent hover:bg-crm-accent-soft hover:text-crm-accent-strong',
          )}
        >
          <Upload className="size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">Choose files</span> or drop them here. PDF or image, up to 8 MB each.
          </span>
          <input
            type="file"
            multiple
            accept={TYPES}
            disabled={pending}
            className="sr-only"
            onChange={(event) => {
              pick(event.target.files)
              // Cleared so the same file can be picked again after an upload.
              event.target.value = ''
            }}
          />
        </label>
        {skipped ? (
          <p role="alert" className="text-sm text-crm-bad">
            {skipped}
          </p>
        ) : null}

        {queue.length > 0 ? (
          <>
            <ul className="grid gap-2">
              {queue.map((item) => (
                <li key={item.key} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 rounded-xl bg-crm-sunken py-2.5 pr-2 pl-4 sm:grid-cols-[minmax(0,1fr)_14rem_12rem_auto]">
                  <p className="truncate text-sm font-semibold max-sm:pr-10" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <Select aria-label={`Type of ${item.file.name}`} value={item.kind} disabled={pending} onChange={(event) => change(item.key, { kind: event.target.value as DocumentKind })}>
                    {DOCUMENT_GROUPS.map((group) => (
                      <optgroup key={group} label={group}>
                        {DOCUMENT_KINDS.filter((kind) => kind.group === group).map((kind) => (
                          <option key={kind.id} value={kind.id}>
                            {kind.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                  <Switch label={item.shared ? 'Share now' : 'Keep back'} checked={item.shared} disabled={pending} onChange={(event) => change(item.key, { shared: event.target.checked })} />
                  <IconButton label={`Take ${item.file.name} off the list`} disabled={pending} className="max-sm:justify-self-end" onClick={() => setQueue((current) => current.filter((other) => other.key !== item.key))}>
                    <X className="size-4" aria-hidden />
                  </IconButton>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-crm-faint">Shared files appear on {first}’s dashboard straight away, with one email.</p>
              <Button variant="primary" busy={pending} onClick={() => void send()}>
                Upload {queue.length === 1 ? 'file' : `${queue.length} files`}
              </Button>
            </div>
          </>
        ) : null}
      </div>

      {removing ? (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          body={`This permanently deletes the file.${removing.shared ? ` ${first} will no longer find it on their dashboard. To only hide it, keep it back instead.` : ''}`}
          action="Remove"
          danger
          busy={pending}
          onClose={() => setRemoving(null)}
          onConfirm={() => void onDelete(removing).then(() => setRemoving(null))}
        />
      ) : null}
    </Panel>
  )
}

function Row({
  leadId,
  document,
  first,
  pending,
  onShare,
  onNote,
  onRemove,
}: {
  leadId: string
  document: JourneyDocument
  first: string
  pending: boolean
  onShare: (document: JourneyDocument, shared: boolean) => void
  onNote: (document: JourneyDocument, note: string) => Promise<boolean>
  onRemove: () => void
}) {
  const [note, setNote] = useState<string | null>(null)
  const label = DOCUMENT_KINDS.find((item) => item.id === document.kind)?.label ?? 'Other'

  return (
    <li className="grid grid-cols-1 items-center gap-x-4 gap-y-2 border-t border-crm-line/70 px-5 py-3.5 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 items-start gap-3">
        <span className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', document.shared ? 'bg-crm-ok-soft text-crm-ok' : 'bg-crm-sunken text-crm-faint')}>
          <FileText className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{document.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-crm-faint">
            <span>{label}</span>
            {document.shared ? <Badge tone="ok">On {first}’s dashboard</Badge> : <Badge tone="warn">Kept back</Badge>}
            <span>{document.shared && document.sharedAt ? `Shared ${formatStamp(document.sharedAt)}` : `Added ${formatStamp(document.uploadedAt)}`}</span>
          </p>
          {!document.shared && note === null ? (
            <button type="button" disabled={pending} onClick={() => setNote(document.note ?? '')} className="mt-1 inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 text-left text-[13px] text-crm-soft hover:text-crm-accent-strong sm:min-h-0">
              <Pencil className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{document.note ?? 'Add why it is kept back'}</span>
            </button>
          ) : null}
          {!document.shared && note !== null ? (
            <form
              className="mt-2 flex max-w-lg flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void onNote(document, note).then((ok) => {
                  if (ok) setNote(null)
                })
              }}
            >
              <Input autoFocus aria-label="Why it is kept back" value={note} maxLength={200} placeholder="Waiting for the final payment" onChange={(event) => setNote(event.target.value)} className="min-w-0 flex-1" />
              <Button type="submit" busy={pending}>
                Save
              </Button>
              <Button variant="ghost" onClick={() => setNote(null)}>
                Cancel
              </Button>
              <p className="w-full text-[13px] text-crm-faint">Only your team sees this.</p>
            </form>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-1 max-lg:pl-13">
        <Button variant={document.shared ? 'secondary' : 'primary'} disabled={pending} onClick={() => onShare(document, !document.shared)} aria-label={document.shared ? `Keep ${document.name} back from ${first}` : `Share ${document.name} with ${first}`}>
          {document.shared ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {document.shared ? 'Keep back' : `Share with ${first}`}
        </Button>
        <a
          href={`/api/crm/journey/file?lead=${leadId}&doc=${document.id}`}
          aria-label={`Download ${document.name}`}
          title="Download"
          className="inline-flex size-11 items-center justify-center rounded-[10px] text-crm-soft transition-colors duration-200 hover:bg-crm-accent-soft hover:text-crm-accent-strong sm:size-9"
        >
          <Download className="size-4" aria-hidden />
        </a>
        <IconButton label={`Remove ${document.name}`} disabled={pending} className="hover:text-crm-bad!" onClick={onRemove}>
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      </div>
    </li>
  )
}
