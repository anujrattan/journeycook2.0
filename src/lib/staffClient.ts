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
  starterPassword?: string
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

export async function fetchStaff(): Promise<{ starterPassword: string; people: DeskPerson[] }> {
  const response = await fetch('/api/crm/staff')
  const body = await read(response)
  if (!response.ok || !body.starterPassword || !Array.isArray(body.people)) {
    throw fail(response, body, 'The desk could not load logins.')
  }
  return { starterPassword: body.starterPassword, people: body.people }
}

export async function createStaff(input: NewDeskLogin): Promise<DeskPerson> {
  const response = await fetch('/api/crm/staff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const body = await read(response)
  if (!response.ok || !body.person) throw fail(response, body, 'The login could not be created.')
  return body.person
}

export async function updateStaff(
  id: string,
  patch: { role?: DeskRole; disabled?: boolean; resetPassword?: boolean },
): Promise<DeskPerson> {
  const response = await fetch('/api/crm/staff', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...patch }),
  })
  const body = await read(response)
  if (!response.ok || !body.person) throw fail(response, body, 'The login did not update.')
  return body.person
}
