-- Compañías y ramos agregados a mano en Condiciones generales (compartidos entre agentes).
create table public.catalogo_condiciones (
  id uuid primary key default gen_random_uuid(),
  aseguradora text not null check (char_length(btrim(aseguradora)) between 1 and 60),
  ramo text not null check (char_length(btrim(ramo)) between 1 and 60),
  creado_por uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index catalogo_condiciones_par on public.catalogo_condiciones (lower(btrim(aseguradora)), lower(btrim(ramo)));
alter table public.catalogo_condiciones enable row level security;
create policy "agentes ven el catalogo" on public.catalogo_condiciones for select to authenticated using (true);
create policy "agentes agregan al catalogo" on public.catalogo_condiciones for insert to authenticated with check (creado_por = auth.uid());
