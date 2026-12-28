import { POLICIES, type PolicyId } from '../data/policies'

export type PortalView =
  | { page: 'home' }
  | { page: 'packages'; q: string; region: string }
  | { page: 'package'; slug: string }
  | { page: 'offers' }
  | { page: 'cruises' }
  | { page: 'groups' }
  | { page: 'destinations'; entry: string }
  | { page: 'destination'; slug: string }
  | {
      page: 'enquire'
      slug: string | null
      offer: string | null
      month: string | null
      travelers: string | null
      where: string | null
    }
  | { page: 'crm'; stage: string; q: string; id: string; due: boolean }
  | { page: 'login'; verified: boolean; forgot: boolean; next: string }
  | { page: 'reset-password'; token: string }
  | { page: 'policy'; id: PolicyId }
  | { page: 'contact' }
  | { page: 'dashboard'; token: string; tab: string }
  | { page: 'trips'; token: string }
  | { page: 'not-found' }

export function parseLocation(pathname: string, search: string): PortalView {
  const params = new URLSearchParams(search)
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean)

  if (parts.length === 0) return { page: 'home' }

  if (parts[0] === 'packages' && parts[1]) {
    return { page: 'package', slug: decodeURIComponent(parts[1]) }
  }

  if (parts[0] === 'packages' && parts.length === 1) {
    return {
      page: 'packages',
      q: params.get('q') ?? '',
      region: params.get('region') ?? '',
    }
  }

  if (parts[0] === 'offers' && parts.length === 1) return { page: 'offers' }

  if (parts[0] === 'cruises' && parts.length === 1) return { page: 'cruises' }

  if (['groups', 'corporate', 'b2b'].includes(parts[0]) && parts.length === 1) return { page: 'groups' }

  if (parts[0] === 'destinations' && parts[1]) {
    return { page: 'destination', slug: decodeURIComponent(parts[1]) }
  }

  if (parts[0] === 'destinations' && parts.length === 1) {
    return { page: 'destinations', entry: params.get('entry') ?? '' }
  }

  if (parts[0] === 'login' && parts.length === 1) {
    return {
      page: 'login',
      verified: params.get('verified') === '1',
      forgot: params.get('forgot') === '1',
      next: params.get('next') ?? '',
    }
  }

  if (parts[0] === 'reset-password' && parts.length === 1) return { page: 'reset-password', token: params.get('token') ?? '' }

  if (parts[0] === 'contact' && parts.length === 1) return { page: 'contact' }

  const policy = parts.length === 1 ? POLICIES.find((item) => item.path === `/${parts[0]}`) : undefined
  if (policy) return { page: 'policy', id: policy.id }

  if (parts[0] === 'dashboard' && parts.length === 1) {
    return {
      page: 'dashboard',
      token: params.get('token') ?? '',
      tab: params.get('tab') ?? '',
    }
  }

  if (parts[0] === 'trips' && parts.length === 1) {
    return { page: 'trips', token: params.get('token') ?? '' }
  }

  if (parts[0] === 'crm' && parts.length === 1) {
    return {
      page: 'crm',
      stage: params.get('stage') ?? '',
      q: params.get('q') ?? '',
      id: params.get('id') ?? '',
      due: params.get('due') === '1',
    }
  }

  if (parts[0] === 'enquire' && parts.length === 1) {
    return {
      page: 'enquire',
      slug: params.get('journey'),
      offer: params.get('offer'),
      month: params.get('month'),
      travelers: params.get('travelers'),
      where: params.get('where'),
    }
  }

  return { page: 'not-found' }
}
