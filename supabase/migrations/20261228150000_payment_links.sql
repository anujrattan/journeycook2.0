-- JourneyCook: payment links made at Razorpay. Each asks for one amount on one trip, so what comes in is matched to it.
-- Only adds to the database. Run after 20261228120000_finance_activity_archive.sql and before the code that uses it.
-- Only the server (service_role) can read or write this table.

create table if not exists public.payment_links (
  id uuid primary key default gen_random_uuid(),
  client_id text not null default 'journeycook',
  lead_id uuid not null references public.leads (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete restrict,
  -- Our own short reference. Razorpay shows it on the payment and in its reports.
  code text not null,
  gateway_link_id text not null unique,
  url text not null,
  amount integer not null check (amount > 0),
  purpose text not null,
  due_date date,
  -- open: can be paid. cancelled and expired: can not. Whether it was paid is read from the trip's payments.
  status text not null default 'open' check (status in ('open', 'cancelled', 'expired')),
  sent_at timestamptz,
  created_by text,
  closed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, code)
);
create index if not exists payment_links_client_idx on public.payment_links (client_id, created_at desc);
create index if not exists payment_links_lead_idx on public.payment_links (lead_id);
create index if not exists payment_links_invoice_idx on public.payment_links (invoice_id);

alter table public.payment_requests add column if not exists link_id uuid references public.payment_links (id) on delete restrict;
create index if not exists payment_requests_link_idx on public.payment_requests (link_id);

alter table public.payment_links enable row level security;
revoke all on public.payment_links from anon, authenticated;
grant all on public.payment_links to service_role;
