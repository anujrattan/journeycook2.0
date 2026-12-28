-- JourneyCook: soft delete, archive, activity, spam limits, settings, invoices and online payments.
-- Everything here only adds to the database, so the site that is already live keeps working.
-- Only the server (service_role) can read or write these tables.

-- 1. Soft delete and archive -------------------------------------------------
alter table public.leads
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by text,
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by text;

create index if not exists leads_deleted_idx on public.leads (client_id, deleted_at) where deleted_at is not null;

-- 2. Activity: what customers did, for the person who owns the trip ----------
create table if not exists public.crm_events (
  id uuid primary key default gen_random_uuid(),
  client_id text not null default 'journeycook',
  lead_id uuid not null references public.leads (id) on delete cascade,
  kind text not null,
  title text not null,
  detail text,
  actor text,
  admin_only boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists crm_events_client_idx on public.crm_events (client_id, created_at desc);
create index if not exists crm_events_lead_idx on public.crm_events (lead_id);

create table if not exists public.crm_event_reads (
  event_id uuid not null references public.crm_events (id) on delete cascade,
  email text not null,
  read_at timestamptz not null default now(),
  primary key (event_id, email)
);
create index if not exists crm_event_reads_email_idx on public.crm_event_reads (email);

-- 3. Settings an admin changes in the CRM ------------------------------------
create table if not exists public.crm_settings (
  client_id text not null default 'journeycook',
  key text not null,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (client_id, key)
);

-- 4. Invoices ----------------------------------------------------------------
create table if not exists public.invoice_templates (
  id uuid primary key default gen_random_uuid(),
  client_id text not null default 'journeycook',
  name text not null,
  is_default boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists invoice_templates_default_idx on public.invoice_templates (client_id) where is_default and deleted_at is null;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  client_id text not null default 'journeycook',
  lead_id uuid not null references public.leads (id) on delete restrict,
  -- Empty until the invoice is issued. Never changes after that.
  number text,
  status text not null default 'draft' check (status in ('draft', 'issued', 'cancelled')),
  issue_date date,
  due_date date,
  total numeric(14, 2) not null default 0,
  -- The seller, customer, lines, tax and template, exactly as they were when issued.
  content jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  issued_at timestamptz,
  sent_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  constraint invoices_number_when_issued check ((status = 'draft') = (number is null))
);
create unique index if not exists invoices_number_idx on public.invoices (client_id, number) where number is not null;
create index if not exists invoices_lead_idx on public.invoices (lead_id);
create index if not exists invoices_client_idx on public.invoices (client_id, created_at desc);

create table if not exists public.invoice_counters (
  client_id text not null,
  series text not null,
  last_number integer not null default 0,
  primary key (client_id, series)
);

-- 5. Payments a customer starts or reports -----------------------------------
create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  client_id text not null default 'journeycook',
  lead_id uuid not null references public.leads (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete restrict,
  payer_email text not null,
  amount integer not null check (amount > 0),
  method text not null check (method in ('gateway', 'upi', 'bank_transfer')),
  -- created: checkout opened. reported: the customer says they paid. Both wait for confirmation.
  status text not null default 'created' check (status in ('created', 'reported', 'confirmed', 'rejected')),
  reference text,
  gateway_order_id text unique,
  gateway_payment_id text unique,
  note text,
  decided_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payment_requests_client_idx on public.payment_requests (client_id, created_at desc);
create index if not exists payment_requests_lead_idx on public.payment_requests (lead_id);
create index if not exists payment_requests_invoice_idx on public.payment_requests (invoice_id);

-- 6. Spam limits ---------------------------------------------------------------
create table if not exists public.rate_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
create index if not exists rate_limits_window_idx on public.rate_limits (window_start);

alter table public.crm_events enable row level security;
alter table public.crm_event_reads enable row level security;
alter table public.crm_settings enable row level security;
alter table public.invoice_templates enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_counters enable row level security;
alter table public.payment_requests enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.crm_events, public.crm_event_reads, public.crm_settings, public.invoice_templates,
  public.invoices, public.invoice_counters, public.payment_requests, public.rate_limits from anon, authenticated;
grant all on public.crm_events, public.crm_event_reads, public.crm_settings, public.invoice_templates,
  public.invoices, public.invoice_counters, public.payment_requests, public.rate_limits to service_role;

-- True while the bucket still has room in its window. One statement, so many requests at once cannot slip past.
create or replace function public.take_rate(p_bucket text, p_limit integer, p_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update
    set hits = case when r.window_start <= now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start <= now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v_hits;
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end;
$$;

-- Issues a draft: takes the next number in the series and freezes the invoice, all in one step,
-- so numbers have no gaps and two people can never get the same one.
create or replace function public.issue_invoice(
  p_id uuid,
  p_client text,
  p_series text,
  p_issue_date date,
  p_due_date date,
  p_total numeric,
  p_content jsonb,
  p_expected timestamptz
)
returns setof public.invoices
language plpgsql
set search_path = ''
as $$
declare
  v_invoice public.invoices;
  v_next integer;
  v_number text;
begin
  select * into v_invoice from public.invoices where id = p_id and client_id = p_client for update;
  if not found or v_invoice.status <> 'draft' or v_invoice.updated_at <> p_expected then
    return;
  end if;
  insert into public.invoice_counters as c (client_id, series, last_number)
  values (p_client, p_series, 1)
  on conflict (client_id, series) do update set last_number = c.last_number + 1
  returning last_number into v_next;
  v_number := p_series || lpad(v_next::text, 4, '0');
  if length(v_number) > 16 then
    raise exception 'The invoice number % is longer than 16 characters.', v_number;
  end if;
  return query
    update public.invoices
      set status = 'issued', number = v_number, issue_date = p_issue_date, due_date = p_due_date,
          total = p_total, content = p_content, issued_at = now(), updated_at = now()
    where id = p_id
    returning *;
end;
$$;

-- Adds a confirmed payment to the trip once. Safe to call twice for the same payment,
-- which happens when the browser and the gateway both report it.
create or replace function public.confirm_payment(
  p_request uuid,
  p_client text,
  p_payment jsonb,
  p_gateway_payment text,
  p_by text
)
returns table (lead_id uuid, added boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_request public.payment_requests;
  v_data jsonb;
  v_payments jsonb;
begin
  select * into v_request from public.payment_requests r where r.id = p_request and r.client_id = p_client for update;
  if not found then
    return;
  end if;
  if v_request.status = 'confirmed' then
    return query select v_request.lead_id, false;
    return;
  end if;
  select l.additional_data into v_data from public.leads l where l.id = v_request.lead_id and l.client_id = p_client for update;
  if v_data is null or jsonb_typeof(v_data #> '{journey,trip}') is distinct from 'object' then
    raise exception 'This payment has no trip to be added to.';
  end if;
  v_payments := case when jsonb_typeof(v_data #> '{journey,payments}') = 'array' then v_data #> '{journey,payments}' else '[]'::jsonb end;
  -- A trip may hold only a typed-in "paid" figure. Keep it as its own line so it is not lost.
  if jsonb_array_length(v_payments) = 0 and jsonb_typeof(v_data #> '{journey,trip,paid}') = 'number' and (v_data #>> '{journey,trip,paid}')::numeric > 0 then
    v_payments := jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'date', (p_payment ->> 'date'), 'amount', (v_data #> '{journey,trip,paid}'),
      'mode', 'other', 'note', 'Paid before payments were listed'));
  end if;
  v_payments := v_payments || jsonb_build_array(p_payment);
  v_data := jsonb_set(v_data, '{journey,payments}', v_payments);
  v_data := jsonb_set(v_data, '{journey,trip,paid}', to_jsonb((
    select coalesce(sum(case when item ->> 'refund' = 'true' then -(item ->> 'amount')::numeric else (item ->> 'amount')::numeric end), 0)
    from jsonb_array_elements(v_payments) item)));
  update public.leads l set additional_data = v_data, updated_at = now() where l.id = v_request.lead_id;
  update public.payment_requests r
    set status = 'confirmed', gateway_payment_id = coalesce(p_gateway_payment, r.gateway_payment_id), decided_by = p_by, updated_at = now()
    where r.id = p_request;
  return query select v_request.lead_id, true;
end;
$$;

revoke execute on function public.take_rate(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.issue_invoice(uuid, text, text, date, date, numeric, jsonb, timestamptz) from public, anon, authenticated;
revoke execute on function public.confirm_payment(uuid, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.take_rate(text, integer, integer) to service_role;
grant execute on function public.issue_invoice(uuid, text, text, date, date, numeric, jsonb, timestamptz) to service_role;
grant execute on function public.confirm_payment(uuid, text, jsonb, text, text) to service_role;
