import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { DOCUMENT_KINDS, type TravelerTrip } from '../../../shared/journey'
import { navigate } from '../../lib/navigate'
import { passportExpiryStatus } from '../../lib/passport'
import {
  CUSTOMER_DOC_KINDS,
  deleteCustomerDocument,
  TravelerSignedOut,
  updateCustomerDocument,
  uploadCustomerDocument,
  type CustomerDocKind,
  type CustomerDocument,
  type SavedCompanion,
  type TravelerProfile,
} from '../../lib/travelerClient'
import { longDate } from '../../lib/tripFormat'
import { PageHead } from './dashboard/ui'

const panel = 'rounded-[1.5rem] bg-white shadow-[0_1px_2px_rgba(11,20,38,0.04),0_12px_32px_rgba(11,20,38,0.05)] ring-1 ring-primary/[0.06]'
const field =
  'mt-1.5 min-h-11 w-full rounded-xl border border-primary/12 bg-background px-3.5 text-sm text-primary transition-colors focus:border-navy focus:outline-none'
const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-45'
const quiet =
  'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-primary/12 bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-primary/35 disabled:opacity-45'

const ACCEPTED = 'image/jpeg,image/png,image/webp,application/pdf'
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
const MAX_BYTES = 8 * 1024 * 1024

function formatBytes(bytes: number): string {
  if (bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function docKindMeta(kind: CustomerDocKind) {
  return CUSTOMER_DOC_KINDS.find((item) => item.id === kind) ?? CUSTOMER_DOC_KINDS[CUSTOMER_DOC_KINDS.length - 1]
}

function isImageMime(mime: string): boolean {
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp'
}

type ModalState =
  | { mode: 'upload'; kind: CustomerDocKind; holderId: string; replace?: CustomerDocument }
  | { mode: 'edit'; doc: CustomerDocument }

export function DocumentsVaultTab({
  initialHolder = 'self',
  trips,
  documents,
  profile,
  companions,
  onNotice,
  onError,
}: {
  initialHolder?: string
  trips: TravelerTrip[]
  documents: CustomerDocument[]
  profile: TravelerProfile | null
  companions: SavedCompanion[]
  onNotice: (message: string) => void
  onError: (message: string | null) => void
}) {
  const [holderId, setHolderId] = useState(initialHolder)
  const [modal, setModal] = useState<ModalState | null>(null)
  const [preview, setPreview] = useState<CustomerDocument | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const activeHolderId =
    holderId === 'self' || companions.some((c) => c.id === holderId) ? holderId : 'self'
  const selfName = profile?.name || profile?.email.split('@')[0] || 'My documents'

  const holders = useMemo(
    () => [
      { id: 'self', label: profile?.firstName ? `${profile.firstName} (You)` : 'My documents' },
      ...companions.map((c) => ({ id: c.id, label: c.relation ? `${c.name} (${c.relation})` : c.name })),
    ],
    [profile?.firstName, companions],
  )

  const holderDocs = useMemo(
    () => documents.filter((doc) => (doc.holderId || 'self') === activeHolderId),
    [documents, activeHolderId],
  )

  const tripFiles = trips.flatMap((trip) => trip.documents.map((doc) => ({ trip, doc })))
  const requiredKinds = CUSTOMER_DOC_KINDS.filter((k) => k.required)
  const optionalKinds = CUSTOMER_DOC_KINDS.filter((k) => !k.required && k.id !== 'other')
  const otherDocs = holderDocs.filter((doc) => doc.kind === 'other')

  const requiredDone = requiredKinds.filter((k) => holderDocs.some((doc) => doc.kind === k.id)).length

  async function removeDoc(doc: CustomerDocument) {
    setBusyId(doc.id)
    onError(null)
    try {
      await deleteCustomerDocument(doc.id)
      if (preview?.id === doc.id) setPreview(null)
      onNotice(`${docKindMeta(doc.kind).label} removed.`)
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard%3Ftab%3Ddocuments', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Could not remove that document.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHead
        eyebrow="Secure vault"
        title="Documents"
        description={
          <>
            Upload passports, IDs and visas once. They stay with your account, so you and your advisor can reuse them for every booking.
            <span className="mt-2 flex items-center gap-1.5 text-xs text-secondary">
              <ShieldCheck className="size-3.5 shrink-0 text-navy" aria-hidden />
              Private to you and the JourneyCook desk. JPEG, PNG, WebP or PDF, up to 8 MB each.
            </span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setModal({ mode: 'upload', kind: 'other', holderId: activeHolderId })}
            className={cta}
          >
            <Upload className="size-4" aria-hidden />
            Upload document
          </button>
        }
      />
    <div className="grid gap-6">
      {tripFiles.length > 0 ? (
        <section aria-labelledby="trip-files-title" className={`${panel} p-6 sm:p-8`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">From your advisor</p>
          <h2 id="trip-files-title" className="mt-1 font-display text-3xl text-primary">
            Trip documents
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tripFiles.map(({ trip, doc }) => (
              <li key={doc.id}>
                <a
                  href={`/api/traveler/file?lead=${trip.id}&doc=${doc.id}`}
                  className="flex min-h-16 items-center gap-3 rounded-2xl bg-background/60 p-3 ring-1 ring-primary/[0.05] transition-colors hover:bg-background"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-navy ring-1 ring-primary/[0.06]">
                    <FileText className="size-[18px]" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-primary">{doc.name}</span>
                    <span className="block truncate text-xs text-secondary">
                      {DOCUMENT_KINDS.find((item) => item.id === doc.kind)?.label ?? doc.kind} · {trip.title}
                    </span>
                  </span>
                  <Download className="size-4 shrink-0 text-secondary" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`${panel} p-6 sm:p-8`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          {holders.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Traveler documents">
              {holders.map((holder) => {
                const count = documents.filter((d) => (d.holderId || 'self') === holder.id).length
                const active = activeHolderId === holder.id
                return (
                  <button
                    key={holder.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setHolderId(holder.id)}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      active ? 'bg-ink text-white' : 'bg-background text-primary ring-1 ring-primary/10 hover:ring-primary/30'
                    }`}
                  >
                    <span>{holder.label}</span>
                    {count > 0 ? (
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-white text-secondary'}`}>
                        {count}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">
              Required documents · {requiredDone} / {requiredKinds.length} uploaded
            </p>
          )}

          {holders.length > 1 ? (
            <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-accent-dark tabular-nums">
              {requiredDone} / {requiredKinds.length} required ready
            </span>
          ) : null}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {requiredKinds.map((meta) => {
            const match = holderDocs.find((doc) => doc.kind === meta.id) ?? null
            return (
              <DocumentSlotCard
                key={meta.id}
                label={meta.label}
                hint={meta.hint}
                required
                doc={match}
                busy={match !== null && busyId === match.id}
                onUpload={() => setModal({ mode: 'upload', kind: meta.id, holderId: activeHolderId })}
                onReplace={() => match && setModal({ mode: 'upload', kind: meta.id, holderId: activeHolderId, replace: match })}
                onEdit={() => match && setModal({ mode: 'edit', doc: match })}
                onView={() => match && setPreview(match)}
                onDelete={() => match && void removeDoc(match)}
              />
            )
          })}
        </div>
      </section>

      <section className={`${panel} p-6 sm:p-8`}>
        <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Optional & reusable</p>
        <h3 className="mt-1 font-display text-3xl text-primary">Additional travel documents</h3>
        <p className="mt-1 text-sm text-secondary">Keep PAN, photos, visas, or insurance handy so nothing needs to be resent on WhatsApp.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {optionalKinds.map((meta) => {
            const match = holderDocs.find((doc) => doc.kind === meta.id) ?? null
            return (
              <DocumentSlotCard
                key={meta.id}
                label={meta.label}
                hint={meta.hint}
                doc={match}
                busy={match !== null && busyId === match.id}
                onUpload={() => setModal({ mode: 'upload', kind: meta.id, holderId: activeHolderId })}
                onReplace={() => match && setModal({ mode: 'upload', kind: meta.id, holderId: activeHolderId, replace: match })}
                onEdit={() => match && setModal({ mode: 'edit', doc: match })}
                onView={() => match && setPreview(match)}
                onDelete={() => match && void removeDoc(match)}
              />
            )
          })}
        </div>
      </section>

      {otherDocs.length > 0 ? (
        <section className={`${panel} p-6 sm:p-8`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-primary">Other saved files</h3>
              <p className="text-sm text-secondary">Extra IDs, NOCs, tickets or supporting files.</p>
            </div>
            <button
              type="button"
              onClick={() => setModal({ mode: 'upload', kind: 'other', holderId: activeHolderId })}
              className={quiet}
            >
              <Plus className="size-3.5" aria-hidden />
              Add file
            </button>
          </div>
          <ul className="mt-5 divide-y divide-subtle">
            {otherDocs.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  {isImageMime(doc.mime) ? (
                    <img
                      src={`/api/traveler/documents?doc=${encodeURIComponent(doc.id)}&inline=1`}
                      alt={doc.name}
                      className="size-12 shrink-0 rounded-xl border border-primary/10 object-cover"
                    />
                  ) : (
                    <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-sand/70 text-accent-dark">
                      <FileText className="size-5" aria-hidden />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary">{doc.name}</p>
                    <p className="text-xs text-secondary">
                      {[formatBytes(doc.size), longDate(doc.uploadedAt.slice(0, 10)), doc.note].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setPreview(doc)} className={quiet}>
                    View
                  </button>
                  <button type="button" onClick={() => setModal({ mode: 'upload', kind: doc.kind, holderId: doc.holderId, replace: doc })} className={quiet}>
                    <RefreshCw className="size-3.5" aria-hidden />
                    Replace
                  </button>
                  <button type="button" onClick={() => setModal({ mode: 'edit', doc })} className={quiet}>
                    <Pencil className="size-3.5" aria-hidden />
                    Edit
                  </button>
                  <a href={`/api/traveler/documents?doc=${encodeURIComponent(doc.id)}`} className={quiet}>
                    <Download className="size-3.5" aria-hidden />
                    Download
                  </a>
                  <button
                    type="button"
                    disabled={busyId === doc.id}
                    aria-label={`Delete ${doc.name}`}
                    onClick={() => void removeDoc(doc)}
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-primary/12 text-secondary hover:border-accent hover:text-accent-dark disabled:opacity-45"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {modal ? (
        <DocumentModal
          state={modal}
          holders={holders}
          selfName={selfName}
          onClose={() => setModal(null)}
          onDone={(msg) => {
            setModal(null)
            onNotice(msg)
          }}
          onError={onError}
        />
      ) : null}

      {preview ? <DocumentPreviewModal doc={preview} onClose={() => setPreview(null)} /> : null}
    </div>
    </div>
  )
}

function DocumentSlotCard({
  label,
  hint,
  required,
  doc,
  busy,
  onUpload,
  onReplace,
  onEdit,
  onView,
  onDelete,
}: {
  label: string
  hint: string
  required?: boolean
  doc: CustomerDocument | null
  busy: boolean
  onUpload: () => void
  onReplace: () => void
  onEdit: () => void
  onView: () => void
  onDelete: () => void
}) {
  const expiry = doc?.expiresOn ? passportExpiryStatus(doc.expiresOn) : null

  if (!doc) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/20 bg-background/50 p-4 transition-colors hover:border-navy/40 sm:flex-col sm:items-stretch sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:justify-between">
            <h4 className="text-sm font-semibold text-primary">{label}</h4>
            {required ? (
              <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent-dark uppercase">
                Required
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-secondary">{hint}</p>
        </div>
        <button
          type="button"
          onClick={onUpload}
          aria-label={`Upload ${label}, image or PDF`}
          className="inline-flex min-h-11 shrink-0 cursor-pointer sm:mt-5 sm:w-full items-center justify-center gap-2 rounded-full border border-primary/15 bg-white px-4 text-xs font-semibold text-primary transition-colors hover:border-navy hover:text-navy"
        >
          <Upload className="size-3.5" aria-hidden />
          Upload<span className="hidden sm:inline"> image or PDF</span>
        </button>
      </div>
    )
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-primary/[0.08] bg-white shadow-[0_6px_20px_rgba(11,20,38,0.04)]">
      <button
        type="button"
        onClick={onView}
        className="group relative flex h-32 w-full cursor-pointer items-center justify-center overflow-hidden bg-background/80"
        aria-label={`View ${label}`}
      >
        {isImageMime(doc.mime) ? (
          <img
            src={`/api/traveler/documents?doc=${encodeURIComponent(doc.id)}&inline=1`}
            alt={label}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-accent-dark">
            <FileText className="size-9" aria-hidden />
            <span className="text-[11px] font-semibold uppercase tracking-wider">PDF document</span>
          </div>
        )}
        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-navy shadow-sm">
          <CheckCircle2 className="size-3" aria-hidden />
          Saved
        </span>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-semibold text-primary">{label}</h4>
          {expiry && (expiry.state === 'expired' || expiry.state === 'soon') ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent-dark">
              <AlertTriangle className="size-3" aria-hidden />
              {expiry.state === 'expired' ? 'Expired' : 'Expiring soon'}
            </span>
          ) : null}
        </div>
        <p className="mt-1 truncate text-xs text-secondary" title={doc.name}>
          {doc.name}
        </p>
        <p className="mt-0.5 text-[11px] text-secondary">
          {[
            formatBytes(doc.size),
            doc.expiresOn ? `Expires ${longDate(doc.expiresOn)}` : `Added ${longDate(doc.uploadedAt.slice(0, 10))}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {doc.note ? <p className="mt-1.5 line-clamp-2 text-xs text-secondary">{doc.note}</p> : null}

        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
          <button type="button" onClick={onReplace} className={quiet}>
            <RefreshCw className="size-3" aria-hidden />
            Replace
          </button>
          <button type="button" onClick={onEdit} aria-label={`Edit ${label}`} className={quiet}>
            <Pencil className="size-3" aria-hidden />
          </button>
          <a
            href={`/api/traveler/documents?doc=${encodeURIComponent(doc.id)}`}
            aria-label={`Download ${label}`}
            className={quiet}
          >
            <Download className="size-3" aria-hidden />
          </a>
          <button
            type="button"
            disabled={busy}
            aria-label={`Delete ${label}`}
            onClick={onDelete}
            className="ml-auto inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-primary/12 text-secondary hover:border-accent hover:text-accent-dark disabled:opacity-45"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  )
}

function DocumentModal({
  state,
  holders,
  selfName,
  onClose,
  onDone,
  onError,
}: {
  state: ModalState
  holders: { id: string; label: string }[]
  selfName: string
  onClose: () => void
  onDone: (message: string) => void
  onError: (message: string | null) => void
}) {
  const initialKind = state.mode === 'edit' ? state.doc.kind : state.kind
  const initialHolder = state.mode === 'edit' ? state.doc.holderId : state.holderId
  const initialExpiry = state.mode === 'edit' ? state.doc.expiresOn : state.replace?.expiresOn ?? ''
  const initialNote = state.mode === 'edit' ? state.doc.note : state.replace?.note ?? ''

  const [kind, setKind] = useState<CustomerDocKind>(initialKind)
  const [holderId, setHolderId] = useState(initialHolder)
  const [expiresOn, setExpiresOn] = useState(initialExpiry)
  const [note, setNote] = useState(initialNote)
  const [file, setFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const previewUrl = useMemo(() => {
    if (!file || !file.type.startsWith('image/')) return null
    return URL.createObjectURL(file)
  }, [file])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function pickFile(chosen: File | null) {
    setLocalError(null)
    if (!chosen) return setFile(null)
    if (!ALLOWED_TYPES.has(chosen.type)) {
      setLocalError('Please choose a JPEG, PNG, WebP image or a PDF file.')
      return
    }
    if (chosen.size > MAX_BYTES) {
      setLocalError('That file is larger than 8 MB. Choose a smaller scan or photo.')
      return
    }
    setFile(chosen)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)
    onError(null)

    if (state.mode === 'edit') {
      setSaving(true)
      try {
        await updateCustomerDocument({ id: state.doc.id, kind, holderId, expiresOn, note })
        onDone('Document details updated.')
      } catch (reason: unknown) {
        if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard%3Ftab%3Ddocuments', { replace: true })
        setLocalError(reason instanceof Error ? reason.message : 'Could not update document details.')
      } finally {
        setSaving(false)
      }
      return
    }

    if (!file) {
      setLocalError('Choose an image or PDF file to upload.')
      return
    }
    setSaving(true)
    try {
      await uploadCustomerDocument({
        file,
        kind,
        holderId,
        expiresOn,
        note,
        replaceId: state.replace?.id,
      })
      onDone(state.replace ? 'Document updated and saved to your account.' : 'Document uploaded and saved to your account.')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard%3Ftab%3Ddocuments', { replace: true })
      setLocalError(reason instanceof Error ? reason.message : 'Could not upload that file.')
    } finally {
      setSaving(false)
    }
  }

  const showExpiry = kind === 'passport_front' || kind === 'passport_back' || kind === 'visa' || kind === 'insurance'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={state.mode === 'edit' ? 'Edit document details' : state.replace ? 'Replace document' : 'Upload document'}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[1.75rem] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_24px_70px_rgba(11,20,38,0.22)] sm:rounded-[1.75rem] sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-accent-dark uppercase">
              {state.mode === 'edit' ? 'Edit details' : state.replace ? 'Replace file' : 'Add to vault'}
            </p>
            <h3 className="mt-1 font-display text-3xl text-primary">
              {state.mode === 'edit'
                ? docKindMeta(state.doc.kind).label
                : state.replace
                  ? `Update ${docKindMeta(state.replace.kind).label}`
                  : 'Upload document'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background hover:text-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-4">
          {state.mode === 'upload' ? (
            <div>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED}
                className="sr-only"
                onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  pickFile(event.dataTransfer.files?.[0] ?? null)
                }}
                className="flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/15 bg-background/60 p-4 text-center transition-colors hover:border-navy/45"
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Selected file preview" className="max-h-36 rounded-xl object-contain" />
                ) : file ? (
                  <>
                    <FileText className="size-8 text-accent-dark" aria-hidden />
                    <p className="text-sm font-semibold text-primary">{file.name}</p>
                    <p className="text-xs text-secondary">{formatBytes(file.size)} · Click to change</p>
                  </>
                ) : (
                  <>
                    <Upload className="size-7 text-navy" aria-hidden />
                    <p className="text-sm font-semibold text-primary">Choose an image or PDF</p>
                    <p className="text-xs text-secondary">JPEG, PNG, WebP or PDF · max 8 MB</p>
                  </>
                )}
              </button>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-primary">
              Document type
              <select
                value={kind}
                onChange={(event) => setKind(event.target.value as CustomerDocKind)}
                className={field}
              >
                {CUSTOMER_DOC_KINDS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-primary">
              Belongs to
              <select value={holderId} onChange={(event) => setHolderId(event.target.value)} className={field}>
                {holders.length > 0 ? (
                  holders.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label}
                    </option>
                  ))
                ) : (
                  <option value="self">{selfName}</option>
                )}
              </select>
            </label>
          </div>

          {showExpiry ? (
            <label className="text-xs font-semibold text-primary">
              Expiry date (optional)
              <input
                type="date"
                value={expiresOn}
                onChange={(event) => setExpiresOn(event.target.value)}
                className={field}
              />
            </label>
          ) : null}

          <label className="text-xs font-semibold text-primary">
            Note (optional)
            <input
              maxLength={160}
              placeholder="e.g. Renewed in 2025, Schengen multiple entry"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={field}
            />
          </label>

          {localError ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {localError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} disabled={saving} className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-primary/12 bg-white px-5 text-sm font-semibold text-primary hover:border-primary/35 disabled:opacity-45">
              Cancel
            </button>
            <button type="submit" disabled={saving} className={cta}>
              {saving ? 'Saving…' : state.mode === 'edit' ? 'Save changes' : state.replace ? 'Replace file' : 'Upload & save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DocumentPreviewModal({ doc, onClose }: { doc: CustomerDocument; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const inlineUrl = `/api/traveler/documents?doc=${encodeURIComponent(doc.id)}&inline=1`
  const downloadUrl = `/api/traveler/documents?doc=${encodeURIComponent(doc.id)}`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={doc.name}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-[0_24px_70px_rgba(11,20,38,0.3)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-subtle px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">
              {docKindMeta(doc.kind).label}
            </p>
            <p className="truncate text-sm font-semibold text-primary">{doc.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <a href={inlineUrl} target="_blank" rel="noreferrer" className={quiet}>
              <ExternalLink className="size-3.5" aria-hidden />
              Open
            </a>
            <a href={downloadUrl} className={quiet}>
              <Download className="size-3.5" aria-hidden />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background hover:text-primary"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center overflow-auto bg-background p-4">
          {isImageMime(doc.mime) ? (
            <img src={inlineUrl} alt={doc.name} className="max-h-[70dvh] rounded-xl object-contain" />
          ) : (
            <iframe title={doc.name} src={inlineUrl} className="h-[70dvh] w-full rounded-xl bg-white" />
          )}
        </div>
      </div>
    </div>
  )
}
