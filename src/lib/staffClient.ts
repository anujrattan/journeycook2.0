import { DeskMustChangePassword, DeskSignedOut, type DeskRole } from './crmClient'

export type DeskPerson = {
  id: string
  email: string
  name: string
  firstName: string
  lastName: string
  designation: string
  role: DeskRole
  disabled: boolean
  mustChangePassword: boolean
  protected: boolean
}

export type NewDeskLogin = {
  firstName: string
  lastName: string
  email: string
  designation: string
  role: DeskRole
}

type StaffBody = {
  error?: string
  code?: string
  temporaryPassword?: string
  people?: DeskPerson[]
  person?: DeskPerson
}

async function read(response: Response): Promise<StaffBody> {
  try {
    return (await response.json()) as StaffBody
  } catch {
    return {}
  }
}

function fail(response: Response, body: StaffBody, fallback: string): Error {
  if (response.status === 401) return new DeskSignedOut()
  if (body.code === 'must_change_password') return new DeskMustChangePassword()
  return new Error(body.error || fallback)
}

export async function fetchStaff(): Promise<DeskPerson[]> {
  const response = await fetch('/api/crm/staff')
  const body = await read(response)
  if (!response.ok || !Array.isArray(body.people)) {
    throw fail(response, body, 'The team could not be loaded.')
  }
  return body.people
}

/** The temporary password comes back once. It is not stored anywhere it can be read again. */
export type SavedPerson = { person: DeskPerson; temporaryPassword: string | null }

export async function createStaff(input: NewDeskLogin): Promise<SavedPerson> {
  const response = await fetch('/api/crm/staff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const body = await read(response)
  if (!response.ok || !body.person) throw fail(response, body, 'The login could not be created.')
  return { person: body.person, temporaryPassword: body.temporaryPassword ?? null }
}

export async function updateStaff(
  id: string,
  patch: { role?: DeskRole; disabled?: boolean; resetPassword?: boolean },
): Promise<SavedPerson> {
  const response = await fetch('/api/crm/staff', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...patch }),
  })
  const body = await read(response)
  if (!response.ok || !body.person) throw fail(response, body, 'The login did not update.')
  return { person: body.person, temporaryPassword: body.temporaryPassword ?? null }
}
