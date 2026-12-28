import type { ReactNode } from 'react'
import { leadCode, type CrmLead } from '../../../shared/crm'
import { fullName, sourceLabel, tripMeta, tripName } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { Avatar, TypeTag } from './ui'

/** A short list of records with the same columns as the Enquiries table. It stacks when the panel is narrow. */
export function LeadRows({
  caption,
  leads,
  middle,
  end,
  to,
  onOpen,
}: {
  caption: string
  leads: CrmLead[]
  /** The third column. Contact details unless the list is about something else. */
  middle?: { label: string; cell: (lead: CrmLead) => ReactNode }
  end: { label: string; cell: (lead: CrmLead) => ReactNode }
  /** The page a row leads to, so it can also open in a new tab. */
  to: (lead: CrmLead) => Partial<CrmQuery>
  onOpen: (lead: CrmLead) => void
}) {
  const third = middle ?? { label: 'Contact', cell: (lead: CrmLead) => <Two top={lead.phone ?? lead.email ?? 'No contact details'} under={sourceLabel(lead)} /> }

  const name = (lead: CrmLead) => (
    <a
      href={writeQuery(to(lead))}
      onClick={(event) => {
        event.stopPropagation()
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        onOpen(lead)
      }}
      className="block truncate font-semibold text-crm-ink hover:text-crm-accent-strong"
    >
      {fullName(lead)}
    </a>
  )

  return (
    <div className="@container pb-2">
      <table className="hidden w-full table-fixed text-left text-sm @2xl:table">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-crm-line text-[13px] text-crm-faint">
          <tr>
            <th scope="col" className="w-[26%] py-2 pr-3 pl-5 font-medium">
              Customer
            </th>
            <th scope="col" className="px-3 font-medium">
              Trip
            </th>
            <th scope="col" className="w-29 px-3 font-medium">
              Type
            </th>
            <th scope="col" className="w-[21%] px-3 font-medium">
              {third.label}
            </th>
            <th scope="col" className="w-36 pr-5 pl-3 font-medium">
              {end.label}
            </th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id} onClick={() => onOpen(lead)} className="cursor-pointer border-b border-crm-line/70 transition-colors duration-200 last:border-b-0 hover:bg-crm-sunken">
              <td className="py-3 pr-3 pl-5">
                <div className="flex items-center gap-3">
                  <Avatar name={fullName(lead)} />
                  <div className="min-w-0">
                    {name(lead)}
                    <p className="truncate text-[13px] text-crm-faint tabular-nums">{leadCode(lead)}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <Two top={<span className="font-medium">{tripName(lead)}</span>} under={tripMeta(lead)} />
              </td>
              <td className="px-3 py-3">
                <TypeTag lead={lead} />
              </td>
              <td className="px-3 py-3">{third.cell(lead)}</td>
              <td className="py-3 pr-5 pl-3">{end.cell(lead)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="@2xl:hidden">
        {leads.map((lead) => (
          <li key={lead.id} onClick={() => onOpen(lead)} className="grid cursor-pointer gap-2.5 border-b border-crm-line/70 px-5 py-4 text-sm transition-colors duration-150 last:border-b-0 active:bg-crm-sunken">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {name(lead)}
                <p className="text-[13px] text-crm-faint tabular-nums">{leadCode(lead)}</p>
              </div>
              <div className="shrink-0 text-right">{end.cell(lead)}</div>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{tripName(lead)}</span>
              <TypeTag lead={lead} />
            </div>
            <p className="-mt-1.5 text-[13px] text-crm-faint">{tripMeta(lead)}</p>
            <div className="min-w-0">{third.cell(lead)}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Two lines in one cell: the fact, then the detail under it. */
export function Two({ top, under }: { top: ReactNode; under: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="truncate">{top}</div>
      <p className="truncate text-[13px] text-crm-faint">{under}</p>
    </div>
  )
}
