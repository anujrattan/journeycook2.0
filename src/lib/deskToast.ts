/** Short confirmations that float over the desk, wherever the person has scrolled to. */

export type Toast = { text: string; tone: 'ok' | 'warn' | 'bad' }

let show: ((toast: Toast) => void) | null = null

export function say(text: string, tone: Toast['tone'] = 'ok') {
  show?.({ text, tone })
}

/** The desk listens once. Returns the way to stop. */
export function onSay(listener: (toast: Toast) => void): () => void {
  show = listener
  return () => {
    if (show === listener) show = null
  }
}
