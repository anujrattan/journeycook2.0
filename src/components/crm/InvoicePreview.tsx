import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { invoiceHtml, type InvoiceView } from '../../../shared/invoiceHtml'
import { cx } from '../../lib/crmFormat'

const PAGE = 852

/** The invoice exactly as the customer gets it, scaled down to fit. */
export function InvoicePreview({ view, className }: { view: InvoiceView; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(1100)
  const html = useMemo(() => invoiceHtml(view), [view])

  useLayoutEffect(() => {
    const element = box.current!
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const scale = width > 0 ? Math.min(1, width / PAGE) : 0
  return (
    <div ref={box} className={cx('overflow-hidden rounded-2xl bg-crm-sunken shadow-crm-card', className)} style={{ height: scale > 0 ? height * scale : 480 }}>
      {scale > 0 ? (
        <iframe
          ref={frame}
          title="Invoice preview"
          sandbox="allow-same-origin"
          srcDoc={html}
          onLoad={() => setHeight(frame.current?.contentDocument?.documentElement.scrollHeight ?? 1100)}
          className="block border-0"
          style={{ width: PAGE, height, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        />
      ) : null}
    </div>
  )
}
