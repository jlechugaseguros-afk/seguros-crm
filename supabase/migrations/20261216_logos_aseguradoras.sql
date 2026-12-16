-- Logos de compañías agregadas a mano (compartidos entre agentes).
create table public.logos_aseguradoras (
  clave text primary key check (char_length(clave) between 1 and 60),
  nombre text not null check (char_length(nombre) between 1 and 60),
  src text not null check (src like 'data:image/png;base64,%' and char_length(src) <= 200000),
  w int not null check (w between 1 and 600),
  h int not null check (h between 1 and 600),
  creado_por uuid not null default auth.uid() references auth.users(id)
);
alter table public.logos_aseguradoras enable row level security;
create policy "con sesion ven los logos" on public.logos_aseguradoras for select to authenticated using (true);
create policy "agentes agregan logos" on public.logos_aseguradoras for insert to authenticated
  with check (creado_por = auth.uid() and coalesce(auth.jwt()->'user_metadata'->>'rol','') <> 'cliente');
create policy "agentes cambian sus logos" on public.logos_aseguradoras for update to authenticated
  using (creado_por = auth.uid()) with check (creado_por = auth.uid());
