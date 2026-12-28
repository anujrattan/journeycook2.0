import type { RefObject } from 'react'

/** A field people never see. Programs that fill in every box give themselves away with it. */
export function HumanCheck({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
      <label>
        Leave this empty
        <input ref={inputRef} type="text" name="jc_confirm" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  )
}
