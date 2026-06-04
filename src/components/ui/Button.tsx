import { ArrowRight } from 'lucide-react'
import { type ButtonHTMLAttributes, type ReactNode } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost'
  showArrow?: boolean
  fullWidth?: boolean
}

export function Button({
  children,
  variant = 'primary',
  showArrow = false,
  fullWidth = false,
  className = '',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy/50 disabled:opacity-40 disabled:cursor-not-allowed'

  const variants = {
    // Navy CTA — brand navy bg with white text, clear contrast on light bg
    primary:
      'bg-navy text-white hover:bg-navy-light shadow-sm hover:shadow-md active:scale-[0.99]',
    secondary:
      'border border-black/12 bg-transparent text-primary hover:border-accent/40 hover:bg-accent/[0.05]',
    ghost:
      'text-secondary hover:text-primary',
  }

  return (
    <button
      className={`${base} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
      {showArrow && (
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  )
}
