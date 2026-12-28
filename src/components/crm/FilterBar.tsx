import { RefreshCw, Search, X } from 'lucide-react'
import { LEAD_TYPES, type CrmLead } from '../../../shared/crm'
import { cx, UNASSIGNED } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { IconButton, Input, Select } from './ui'

/** Search, assignee, type and refresh. Every list and the pipeline share it. */
export function FilterBar({
  query,
  leads,
  placeholder,
  loading,
  onQuery,
  onReload,
}: {
  query: CrmQuery
  /** Supplies the assignee choices. Leave out to hide that filter. */
  leads?: CrmLead[]
  placeholder: string
  loading: boolean
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
}) {
  const owners = ownersOf(leads ?? [])
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
      <div className={cx('relative min-w-0 sm:w-72 sm:flex-none', leads ? 'w-full' : 'flex-1')}>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-crm-faint" aria-hidden />
        <Input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query.q}
          onChange={(event) => onQuery({ q: event.target.value })}
          className="pr-10 border-transparent pl-9 shadow-crm-card [&::-webkit-search-cancel-button]:hidden"
        />
        {query.q ? (
          <IconButton label="Clear search" onClick={() => onQuery({ q: '' })} className="absolute! top-1/2 right-0 -translate-y-1/2">
            <X className="size-4" aria-hidden />
          </IconButton>
        ) : null}
      </div>
      {leads ? (
        <Select aria-label="Assignee" value={query.owner} onChange={(event) => onQuery({ owner: event.target.value })} className="w-auto! min-w-0 flex-1 border-transparent shadow-crm-card sm:w-40! sm:flex-none">
          <option value="">Everyone</option>
          <option value={UNASSIGNED}>Unassigned</option>
          {owners.map((owner) => (
            <option key={owner}>{owner}</option>
          ))}
        </Select>
      ) : null}
      {leads ? (
        <Select aria-label="Enquiry type" value={query.type} onChange={(event) => onQuery({ type: event.target.value as CrmQuery['type'] })} className="w-auto! min-w-0 flex-1 border-transparent shadow-crm-card sm:w-36! sm:flex-none">
          <option value="">All types</option>
          {LEAD_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </Select>
      ) : null}
      <IconButton label="Refresh" onClick={onReload} disabled={loading} className="bg-crm-panel shadow-crm-card">
        <RefreshCw className={cx('size-4', loading && 'animate-spin')} aria-hidden />
      </IconButton>
    </div>
  )
}

function ownersOf(leads: CrmLead[]): string[] {
  return [...new Set(leads.flatMap((lead) => (lead.desk.owner ? [lead.desk.owner] : [])))].sort((a, b) => a.localeCompare(b))
}
