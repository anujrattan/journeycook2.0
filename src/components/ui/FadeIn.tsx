import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { type ReactNode } from 'react'

interface FadeInProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  delay?: number
  direction?: 'up' | 'down' | 'none'
}

export function FadeIn({
  children,
  delay = 0,
  direction = 'up',
  className = '',
  ...props
}: FadeInProps) {
  const reduce = useReducedMotion()
  const offset = direction === 'up' ? 24 : direction === 'down' ? -24 : 0

  if (reduce) {
    return <div className={typeof className === 'string' ? className : undefined}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: offset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}
