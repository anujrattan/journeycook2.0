import { FileText, Printer, Send, Smartphone } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { TravelerTrip } from '../../../shared/journey'
import { useBusiness } from '../../lib/business'
import { cx } from '../../lib/crmFormat'
import { itineraryHtml } from '../../lib/itineraryHtml'
import { dayPhotos, looksFor } from '../../lib/tripLook'
import { Sheet } from './DeskModal'
import { Button, Notice } from './ui'

const WIDTHS = [
  { id: 'phone', label: 'Phone', icon: Smartphone },
  { id: 'pages', label: 'PDF pages', icon: FileText },
] as const

/** The customer's own page, before they have it. It shows the days as they stand in the editor, saved or not. */
export function ItineraryPreview({
  trip,
  customer,
  state,
  onSend,
  onClose,
}: {
  trip: TravelerTrip
  customer: string
  /** One line on whether the customer has this version. */
  state: string
  /** Left out when there is nothing to send. */
  onSend?: () => void
  onClose: () => void
}) {
  const business = useBusiness()
  const frame = useRef<HTMLIFrameElement>(null)
  // Most customers open it on a phone, so that is what the desk sees first.
  const [width, setWidth] = useState<(typeof WIDTHS)[number]['id']>('phone')
  const html = useMemo(() => itineraryHtml(trip, { business }), [trip, business])
  const gaps = gapsIn(trip)

  return (
    <Sheet
      title="Itinerary preview"
      subtitle={state}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Preview size" className="hidden rounded-xl bg-crm-sunken p-1 sm:flex">
            {WIDTHS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={width === id}
                onClick={() => setWidth(id)}
                className={cx(
                  'inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-200',
                  width === id ? 'bg-crm-panel text-crm-accent-strong shadow-crm-card' : 'text-crm-soft hover:text-crm-ink',
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            <Button onClick={() => frame.current?.contentWindow?.print()}>
              <Printer className="size-4" aria-hidden />
              Print / PDF
            </Button>
            {onSend ? (
              <Button variant="primary" onClick={onSend}>
                <Send className="size-4" aria-hidden />
                Send to customer
              </Button>
            ) : (
              <Button variant="primary" onClick={onClose}>
                Done
              </Button>
            )}
          </div>
        </div>
      }
    >
      {gaps.length ? (
        <div className="px-4 pb-3 sm:px-6">
          <Notice tone="warn">
            <span className="font-semibold">Still to finish:</span> {gaps.join(' ')}
          </Notice>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 justify-center bg-crm-sunken sm:p-4">
        <iframe
          ref={frame}
          title={`Itinerary as ${customer} sees it`}
          srcDoc={html}
          onLoad={(event) => followInside(event.currentTarget)}
          // No scripts can run in here. Printing is asked for from this side.
          sandbox="allow-same-origin allow-modals"
          className={cx('h-full border-0 bg-white shadow-crm-card transition-[width] duration-300 motion-reduce:transition-none sm:rounded-xl', width === 'phone' ? 'w-full sm:w-[24.5rem]' : 'w-full')}
        />
      </div>
    </Sheet>
  )
}

/** In here a link to a day would open this CRM page again, so jump to the day instead. Other links do nothing in a preview. */
function followInside(frame: HTMLIFrameElement) {
  const page = frame.contentDocument
  page?.addEventListener('click', (event) => {
    const href = (event.target as Element | null)?.closest?.('a')?.getAttribute('href')
    if (href === null || href === undefined) return
    event.preventDefault()
    if (href.startsWith('#')) page.getElementById(href.slice(1))?.scrollIntoView({ block: 'start' })
  })
}

/** What a customer would notice is missing. None of it stops the desk from sending. */
function gapsIn(trip: TravelerTrip): string[] {
  const empty = trip.days.flatMap((day, index) => (day.activities.length ? [] : [index + 1]))
  const untimed = trip.days.flatMap((day) => day.activities).filter((item) => !item.time).length
  const bare = dayPhotos(trip).flatMap((view, index) => (view || trip.days[index]!.photo === 'none' ? [] : [index + 1]))
  const days = (numbers: number[]) => (numbers.length > 1 ? `Days ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)} have` : `Day ${numbers[0]} has`)
  return [
    empty.length ? `${days(empty)} nothing planned.` : '',
    bare.length ? `${days(bare)} no photo.` : '',
    untimed === 0 ? '' : untimed === 1 ? 'One activity has no time.' : `${untimed} activities have no time.`,
    looksFor(trip).length ? '' : 'No theme matches this destination, so it uses the house colours. Check the destination under Edit trip.',
  ].filter(Boolean)
}
