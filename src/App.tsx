import { Footer } from './components/layout/Footer'
import { Navbar } from './components/layout/Navbar'
import { CorePillars } from './components/sections/CorePillars'
import { CTABanner } from './components/sections/CTABanner'
import { FAQ } from './components/sections/FAQ'
import { Hero } from './components/sections/Hero'
import { HowItWorks } from './components/sections/HowItWorks'
import { SmartIntakePortal } from './components/sections/SmartIntakePortal'
import { TrustBar } from './components/sections/TrustBar'
import { WhyJourneyCook } from './components/sections/WhyJourneyCook'

function App() {
  return (
    <div>
      <Navbar />
      <main>
        <Hero />
        <TrustBar />
        <CorePillars />
        <WhyJourneyCook />
        <HowItWorks />
        <SmartIntakePortal />
        <FAQ />
        <CTABanner />
      </main>
      <Footer />
    </div>
  )
}

export default App
