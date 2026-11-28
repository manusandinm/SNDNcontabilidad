-- SNDN Contabilidad · esquema inicial
-- Ejecutar en Supabase: SQL Editor → New query → pegar y Run.

create table if not exists public.settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  client_name text not null default '',
  client_contact text not null default '',
  title text not null default '',
  date date not null,
  valid_until date,
  status text not null default 'borrador'
    check (status in ('borrador', 'enviado', 'aceptado', 'rechazado')),
  notes text not null default '',
  items jsonb not null default '[]'::jsonb,
  settings jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('gasto', 'ingreso')),
  date date not null,
  concept text not null,
  counterparty text not null default '',
  category text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  iva_rate numeric(5, 2) not null default 21,
  person text not null check (person in ('Manu', 'Hugo')),
  account text not null default '',
  notes text not null default '',
  receipt_path text,
  quote_id uuid references public.quotes (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_date_idx on public.transactions (date desc);
create index if not exists transactions_quote_id_idx on public.transactions (quote_id);
create index if not exists quotes_date_idx on public.quotes (date desc);

-- Seguridad: RLS activado y SIN políticas. Solo el servidor de la app,
-- con la clave secreta, puede leer y escribir. La clave pública no da acceso.
alter table public.settings enable row level security;
alter table public.quotes enable row level security;
alter table public.transactions enable row level security;

-- Bucket privado para tickets y facturas (máx. 5 MB, solo imágenes y PDF).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recibos',
  'recibos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do nothing;
