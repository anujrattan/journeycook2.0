import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { navigate } from '../../lib/navigate'

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string
  children: ReactNode
  replace?: boolean
}

export function Link({ href, replace, onClick, children, ...rest }: LinkProps) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return
        }
        if (
          href.startsWith('http') ||
          href.startsWith('mailto:') ||
          href.startsWith('tel:')
        ) {
          return
        }
        event.preventDefault()
        navigate(href, { replace })
      }}
    >
      {children}
    </a>
  )
}

export const wrap = 'mx-auto w-full max-w-7xl px-6 lg:px-8'
