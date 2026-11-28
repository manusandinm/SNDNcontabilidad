-- SNDN Contabilidad · producción (cola de impresión y registro de incidencias)

create table if not exists public.production_jobs (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid references public.quotes (id) on delete set null,
  title text not null,
  client_name text not null default '',
  -- Horas de impresión necesarias (incluye margen por fallos si se quiere).
  total_hours numeric(8, 2) not null check (total_hours >= 0),
  -- Fecha de entrega comprometida con el cliente.
  due_date date,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'imprimiendo', 'impreso', 'entregado', 'cancelado')),
  -- Orden en la cola (menor = antes).
  position double precision not null default 0,
  -- Fecha real de entrega.
  delivered_at date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.production_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.production_jobs (id) on delete cascade,
  date date not null,
  -- impresion: horas impresas de un trabajo · fallo: impresión fallida (horas perdidas)
  -- bloqueo: impresora no disponible esas horas · nota: anotación libre
  kind text not null check (kind in ('impresion', 'fallo', 'bloqueo', 'nota')),
  hours numeric(6, 2) not null default 0 check (hours >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists production_jobs_status_idx on public.production_jobs (status, position);
create index if not exists production_jobs_quote_id_idx on public.production_jobs (quote_id);
create index if not exists production_events_date_idx on public.production_events (date);
create index if not exists production_events_job_id_idx on public.production_events (job_id);

-- Igual que el resto: RLS activado sin políticas, solo accede el servidor.
alter table public.production_jobs enable row level security;
alter table public.production_events enable row level security;
