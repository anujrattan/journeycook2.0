import type {
  ArchitectureType,
  ComparisonRow,
  FAQItem,
  FooterColumn,
  KPIData,
  PillarCard,
  PlanningType,
  ProcessStep,
} from '../types'

export const planningTypes: PlanningType[] = [
  'Corporate Events & Conferences',
  'Private Luxury Travel',
  'Company Offsite',
  'Leadership Retreat',
]

export const architectureTypes: ArchitectureType[] = [
  'Corporate Events & Conferences',
  'Private Luxury Travel',
  'Company Offsite',
  'Small Group Trips',
]

export const budgetRanges = ['₹10L–25L', '₹25L–50L', '₹50L–1Cr', '₹1Cr+']

export const kpis: KPIData[] = [
  { value: '14.2%', label: 'Average Cost Optimization', accent: 'emerald' },
  { value: '6 Hours', label: 'Quote Delivery', accent: 'bronze' },
  { value: '500+', label: 'Travelers Coordinated', accent: 'bronze' },
  { value: '100%', label: 'Execution Commitment', accent: 'emerald' },
]

export const trustIndustries = [
  'Real Estate',
  'Pharmaceuticals',
  'Automotive',
  'Manufacturing',
  'Technology',
]

export const pillars: PillarCard[] = [
  {
    id: 'enterprise',
    title: 'Enterprise Scale & Logistics',
    idealFor: '50–2,000 Travelers',
    items: [
      'Automobile Dealer Incentive Programs',
      'Corporate conferences & large events',
      'Pharmaceutical Seminars & Compliance Events',
      'Real Estate Channel Partner Rewards',
      'Executive Leadership Retreats',
    ],
    description:
      'Dedicated account management, transparent financial structures and end-to-end movement planning.',
    cta: 'Explore Enterprise Programs →',
    image:
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'luxury',
    title: 'Private Luxury Curation',
    idealFor: 'Founders, executives & families',
    items: [
      'Private villa experiences',
      'Luxury resort access',
      'Private aviation coordination',
      'White-glove concierge support',
    ],
    description:
      'Personalized itineraries designed around privacy, comfort and exclusivity.',
    cta: 'Enter Private Luxury Portal →',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'boutique',
    title: 'Small Group & Themed Journeys',
    idealFor: '10–75 Guests',
    items: [
      'Executive offsites',
      'Community experiences',
      'Adventure expeditions',
      'Wellness retreats',
    ],
    description:
      'Curated journeys built around meaningful shared experiences and seamless coordination.',
    cta: 'View Group Experiences →',
    image:
      'https://images.unsplash.com/photo-1519167758481-83f550bb49b8?auto=format&fit=crop&w=1200&q=80',
  },
]

export const comparisonRows: ComparisonRow[] = [
  {
    topic: 'Coordination',
    icon: 'coordination',
    traditional: 'Scattered vendor coordination',
    traditionalDetail:
      'You chase hotels, flights, venues, and ground transport through separate contacts and long email threads.',
    journeycook: 'One team, end to end',
    journeycookDetail:
      'A single JourneyCook team plans, books, and manages your entire trip — corporate program or private journey.',
  },
  {
    topic: 'Speed to quote',
    icon: 'timeline',
    traditional: 'Weeks before you see numbers',
    traditionalDetail:
      'Proposals often take many rounds of calls and revisions before you can make a decision.',
    journeycook: 'Quote in under 6 hours',
    journeycookDetail:
      'Share your brief and receive a clear, itemized quote with destinations and logistics options the same day.',
  },
  {
    topic: 'Pricing clarity',
    icon: 'pricing',
    traditional: 'Opaque fees and markups',
    traditionalDetail:
      'Final costs are hard to compare because line items and margins are rarely shown upfront.',
    journeycook: 'Transparent breakdowns',
    journeycookDetail:
      'You see how your budget is allocated — accommodations, transport, experiences — before you commit.',
  },
  {
    topic: 'Who owns the trip',
    icon: 'accountability',
    traditional: 'A different contact at every stage',
    traditionalDetail:
      'Sales, operations, and on-ground partners hand you off; accountability gets blurred when issues arise.',
    journeycook: 'One point of contact',
    journeycookDetail:
      'The same team that built your quote stays with you from planning through travel and post-trip follow-up.',
  },
  {
    topic: 'Support on the road',
    icon: 'support',
    traditional: 'Help when something breaks',
    traditionalDetail:
      'Support usually kicks in after a problem — delays, changes, or missed connections.',
    journeycook: 'Proactive oversight',
    journeycookDetail:
      'We monitor logistics ahead of time and step in early so disruptions are handled before they escalate.',
  },
  {
    topic: 'How plans are built',
    icon: 'itinerary',
    traditional: 'Off-the-shelf itineraries',
    traditionalDetail:
      'Packages are reshaped to fit your dates rather than built around why you are traveling.',
    journeycook: 'Built around your brief',
    journeycookDetail:
      'Company event, family celebration, or team offsite — the plan reflects your goals, group, and preferences.',
  },
]

export const processSteps: ProcessStep[] = [
  {
    number: '01',
    title: 'Share Your Requirements',
    description:
      'Provide your travel objective, destination preferences, timeline and scale.',
  },
  {
    number: '02',
    title: 'Expert Travel Architecture',
    description:
      'JourneyCook analyzes your requirements and identifies the most effective destinations, venues, logistics and experiences.',
  },
  {
    number: '03',
    title: 'Network Optimization',
    description:
      'Our preferred global partner network is leveraged to identify the strongest value, availability and execution opportunities.',
  },
  {
    number: '04',
    title: 'Quote & Deployment',
    description:
      'Receive a complete execution-ready travel quote and allow JourneyCook to manage the entire experience end-to-end.',
  },
]

export const faqItems: FAQItem[] = [
  {
    question: 'How quickly will I receive my quote?',
    answer:
      'Our team reviews every submission immediately and typically delivers an initial quote within 6 hours.',
  },
  {
    question: 'Do you handle large-scale corporate movements?',
    answer:
      'Yes. JourneyCook manages everything from executive retreats to multi-hundred-person corporate programs and dealer incentive movements.',
  },
  {
    question: 'Can JourneyCook support compliance-sensitive industries?',
    answer:
      'Yes. We regularly support organizations requiring strict documentation, approvals, transparency and financial visibility.',
  },
  {
    question: 'Do you also handle private luxury travel?',
    answer:
      'Absolutely. We curate highly personalized journeys for founders, directors and high-net-worth travelers seeking privacy, exclusivity and seamless execution.',
  },
]

export const footerColumns: FooterColumn[] = [
  {
    title: 'Enterprise',
    links: [
      'Corporate Events',
      'Dealer Incentives',
      'Leadership Retreats',
      'Executive Conferences',
    ],
  },
  {
    title: 'Luxury',
    links: [
      'Private Journeys',
      'Luxury Resorts',
      'Private Villas',
      'Executive Leisure',
    ],
  },
  {
    title: 'Trust & Governance',
    links: [
      'Compliance',
      'Privacy Policy',
      'Terms of Service',
      'Partner Standards',
    ],
  },
]

export const heroImages = [
  {
    src: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=800&q=90',
    alt: 'Ultra-luxury resort infinity pool',
  },
  {
    src: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=800&q=90',
    alt: 'Bespoke luxury destination',
  },
  {
    src: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=90',
    alt: 'Private aviation cabin',
  },
]

export const navLinks = [
  { label: 'Pillars', href: '#pillars' },
  { label: 'Why Us', href: '#why' },
  { label: 'Process', href: '#process' },
  { label: 'Intake', href: '#intake' },
  { label: 'FAQ', href: '#faq' },
]
