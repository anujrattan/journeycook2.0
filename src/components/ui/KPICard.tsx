import { motion } from 'framer-motion'
import type { KPIData } from '../../types'

interface KPICardProps {
  data: KPIData
  index: number
}

export function KPICard({ data, index }: KPICardProps) {
  const accentColor =
    data.accent === 'emerald'
      ? 'text-emerald'
      : data.accent === 'bronze'
        ? 'text-bronze'
        : 'text-primary'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
      whileHover={{ y: -4 }}
      className="group rounded-sm border border-subtle bg-card p-6 transition-colors duration-300 hover:border-brand/25 sm:p-8"
    >
      <p className={`font-display text-3xl font-medium sm:text-4xl ${accentColor}`}>
        {data.value}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-secondary">{data.label}</p>
    </motion.div>
  )
}
