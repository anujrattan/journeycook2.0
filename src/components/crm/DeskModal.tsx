import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../lib/crmFormat'
import { Button, IconButton } from './ui'

type DialogProps = {
  title: string
  onClose: () => void
  children: ReactNode
  /** Shown under the title. */
  subtitle?: ReactNode
  /** Stays in view under the scrolling body. */
  footer?: ReactNode
}

/** The browser's own dialog: it keeps focus inside, blocks the page behind, and gives focus back on close. */
function Dialog({ title, subtitle, onClose, children, footer, className, body = 'overflow-y-auto overscroll-contain px-6 pt-1 pb-6' }: DialogProps & { className: string; body?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current!
    const previous = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    // A form starts in its first field. Anything else starts on the dialog itself, not on the close button.
    const field = window.matchMedia('(pointer: fine)').matches ? dialog.querySelector<HTMLElement>('[data-first-field]') : null
    ;(field ?? dialog).focus({ preventScroll: true })
    return () => {
      dialog.close()
      document.documentElement.style.overflow = previous
    }
  }, [])

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cx('flex-col overflow-hidden border-0 outline-none bg-crm-panel p-0 shadow-crm-float open:flex', className)}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }}
      onCancel={(event) => {
        // A file picker inside the dialog also fires cancel.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
        <div className="min-w-0 pt-1">
          <h2 id={titleId} className="text-xl leading-snug font-semibold text-crm-ink">
            {title}
          </h2>
          {subtitle ? <div className="mt-1 text-sm text-crm-soft">{subtitle}</div> : null}
        </div>
        <IconButton label="Close" onClick={onClose} className="-mr-2">
          <X className="size-5" aria-hidden />
        </IconButton>
      </header>
      <div className={cx('min-h-0 flex-1', body)}>{children}</div>
      {footer ? <footer className="border-t border-crm-line bg-crm-panel px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</footer> : null}
    </dialog>
  )
}

export function Drawer(props: DialogProps) {
  return <Dialog {...props} className="crm-drawer ml-auto h-dvh w-full sm:my-3 sm:mr-3 sm:h-[calc(100dvh-1.5rem)] sm:w-[35rem] sm:rounded-[1.25rem]" />
}

export function Modal(props: DialogProps) {
  return <Dialog {...props} className="crm-modal m-auto max-h-[calc(100dvh-2rem)]! w-[calc(100%-2rem)] max-w-md! rounded-[1.25rem]" />
}

/** Nearly the whole screen, for reading a page inside it. The content scrolls itself. */
export function Sheet(props: DialogProps) {
  return <Dialog {...props} body="flex flex-col" className="crm-modal m-auto h-dvh max-h-none! w-full max-w-none! sm:h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-[76rem]! sm:rounded-[1.25rem]" />
}

export function ConfirmDialog({
  title,
  body,
  action,
  keep = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string
  body: ReactNode
  action: string
  /** The button that changes nothing. Say what is kept when the action itself is a cancel. */
  keep?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={busy}>
            {keep}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>
            {action}
          </Button>
        </div>
      }
    >
      <div className="text-sm leading-relaxed text-crm-soft">{body}</div>
    </Modal>
  )
}
