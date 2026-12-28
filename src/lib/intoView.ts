/** A ref that brings a message into view when it replaces a long form. */
export function intoView(node: HTMLElement | null) {
  node?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
