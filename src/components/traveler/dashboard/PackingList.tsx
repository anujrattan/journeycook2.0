import { Check, Plus, RotateCcw, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { eyebrow, field, panel, ProgressBar } from './ui'

type PackItem = { id: string; label: string; done: boolean }

const DEFAULTS = [
  'Passport (and a photocopy)',
  'Visa or e-visa printout',
  'Flight tickets and hotel vouchers',
  'Travel insurance policy',
  'Forex card or some local currency',
  'Phone charger and travel adapter',
  'Regular medicines',
  'Comfortable walking shoes',
]

function storageKey(tripId: string) {
  return `jc-packing-${tripId}`
}

function load(tripId: string): PackItem[] {
  try {
    const raw = window.localStorage.getItem(storageKey(tripId))
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is PackItem => typeof item?.id === 'string' && typeof item?.label === 'string')
          .map((item) => ({ id: item.id, label: item.label, done: Boolean(item.done) }))
      }
    }
  } catch {
    // Private mode or bad JSON: fall back to the starter list.
  }
  return DEFAULTS.map((label, index) => ({ id: `d${index}`, label, done: false }))
}

/** A personal packing list, kept in this browser only. */
export function PackingList({ tripId }: { tripId: string }) {
  const [items, setItems] = useState<PackItem[]>(() => load(tripId))
  const [draft, setDraft] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey(tripId), JSON.stringify(items))
    } catch {
      // Storage full or blocked; the list still works for this visit.
    }
  }, [tripId, items])

  const done = items.filter((item) => item.done).length

  function add(event: FormEvent) {
    event.preventDefault()
    const label = draft.trim().slice(0, 80)
    if (!label) return
    setItems((current) => [...current, { id: crypto.randomUUID(), label, done: false }])
    setDraft('')
  }

  return (
    <section id="packing" aria-labelledby="packing-title" className={`${panel} scroll-mt-36 p-5 sm:p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className={eyebrow}>Packing list</p>
          <h3 id="packing-title" className="mt-1 font-display text-2xl text-primary">
            Don’t forget
          </h3>
        </div>
        <span className="text-xs font-semibold text-secondary tabular-nums">
          {done}/{items.length} packed
        </span>
      </div>
      <div className="mt-4">
        <ProgressBar value={items.length ? (done / items.length) * 100 : 0} label={`${done} of ${items.length} items packed`} />
      </div>
      <ul className="mt-4 grid gap-0.5">
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-1">
            <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm transition-colors hover:bg-background/70">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, done: !row.done } : row)))}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={`inline-flex size-5 shrink-0 items-center justify-center rounded-md ring-1 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-navy ${
                  item.done ? 'bg-navy text-white ring-navy' : 'bg-white ring-primary/25'
                }`}
              >
                {item.done ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </span>
              <span className={item.done ? 'text-secondary line-through decoration-primary/25' : 'text-primary'}>{item.label}</span>
            </label>
            <button
              type="button"
              aria-label={`Remove ${item.label}`}
              onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary opacity-100 transition-opacity hover:bg-background hover:text-accent-dark sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <label htmlFor={`pack-${tripId}`} className="sr-only">
          Add an item to pack
        </label>
        <input
          id={`pack-${tripId}`}
          value={draft}
          maxLength={80}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add an item"
          className={`${field} mt-0 min-h-11`}
        />
        <button
          type="submit"
          aria-label="Add item"
          disabled={!draft.trim()}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </form>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-secondary">
        <span>Saved on this device only.</span>
        <button
          type="button"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true)
              return
            }
            setItems(DEFAULTS.map((label, index) => ({ id: `d${index}`, label, done: false })))
            setConfirmReset(false)
          }}
          onBlur={() => setConfirmReset(false)}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-2 font-semibold hover:bg-background ${confirmReset ? 'text-accent-dark' : 'text-navy'}`}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          {confirmReset ? 'Click again to reset' : 'Reset list'}
        </button>
      </div>
    </section>
  )
}
