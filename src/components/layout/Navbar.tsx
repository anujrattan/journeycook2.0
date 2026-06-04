import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { navLinks } from '../../data/content'
import { scrollToSection } from '../../hooks/useScrollTo'

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  const handleNavClick = (href: string) => {
    setMobileOpen(false)
    scrollToSection(href)
  }

  return (
    <>
      {/* Main nav — always glass so links stay readable over the hero */}
      <header
        className={`fixed inset-x-0 top-0 z-40 h-[var(--nav-height)] glass-nav border-b transition-all duration-500 ${
          scrolled ? 'border-subtle shadow-sm' : 'border-transparent'
        }`}
      >
        <nav
          className="mx-auto flex h-full max-w-7xl items-center justify-between px-6 lg:px-8"
          aria-label="Main navigation"
        >
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group flex h-full shrink-0 items-center transition-opacity hover:opacity-85"
            aria-label="JourneyCook — back to top"
          >
            <img
              src="/assets/logos/JC - No bg.png"
              alt="JourneyCook"
              className="h-[calc(var(--nav-height)-0.875rem)] w-auto max-h-[4.25rem] object-contain sm:max-h-[4rem] lg:max-h-[4.25rem]"
            />
          </button>

          {/* Desktop nav */}
          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => (
              <button
                key={link.href}
                type="button"
                onClick={() => handleNavClick(link.href)}
                className="font-body text-[13px] font-medium text-primary/80 transition-colors duration-200 hover:text-primary"
              >
                {link.label}
              </button>
            ))}
            <div className="ml-1 h-4 w-px bg-brand/20" aria-hidden />
            <button
              type="button"
              onClick={() => handleNavClick('#intake')}
              className="inline-flex items-center gap-2 border border-accent/35 bg-accent/[0.08]
                         px-4 py-2 font-mono text-[11px] uppercase tracking-[0.15em] text-accent-dark
                         transition-all duration-300 hover:bg-accent/[0.14] hover:border-accent/55"
            >
              Get Quote
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="text-secondary transition-colors hover:text-primary md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {/* Mobile drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden glass-nav border-b border-subtle md:hidden"
            >
              <div className="flex flex-col gap-0.5 px-6 py-5">
                {/* Mobile logo */}
                <div className="mb-4 flex items-center">
                  <img
                    src="/assets/logos/JC - No bg.png"
                    alt="JourneyCook"
                    className="h-[calc(var(--nav-height)-0.875rem)] w-auto max-h-[4.25rem] object-contain"
                  />
                </div>
                {navLinks.map((link) => (
                  <button
                    key={link.href}
                    type="button"
                    onClick={() => handleNavClick(link.href)}
                    className="py-3 text-left text-sm text-secondary/80 transition-colors hover:text-primary"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleNavClick('#intake')}
                  className="mt-4 w-full border border-accent/35 bg-accent/[0.08] py-3
                             font-mono text-[11px] uppercase tracking-[0.15em] text-accent-dark"
                >
                  Get Quote
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  )
}
