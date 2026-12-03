-- Mensajería interna Admin -> Equipo (Reclutamiento / Operaciones).
-- Ejecutar en el SQL Editor de Supabase. Idempotente.

create table if not exists public.mensajes_internos (
  id uuid primary key default gen_random_uuid(),
  remitente_correo text not null,
  remitente_rol text not null default 'admin',
  destinatario_rol text not null check (destinatario_rol in ('reclutador', 'operaciones', 'todos')),
  asunto text not null check (char_length(asunto) between 1 and 120),
  contenido text not null check (char_length(contenido) between 1 and 2000),
  leido boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists mensajes_internos_destinatario_idx
  on public.mensajes_internos (destinatario_rol, created_at desc);

alter table public.mensajes_internos enable row level security;

-- Rol del usuario autenticado (app_metadata.rol, asignado por el servidor).
create or replace function public.rol_actual() returns text
language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'rol', '')
$$;

drop policy if exists mensajes_select on public.mensajes_internos;
create policy mensajes_select on public.mensajes_internos for select to authenticated
  using (
    public.rol_actual() = 'admin'
    or destinatario_rol = public.rol_actual()
    or destinatario_rol = 'todos'
  );

drop policy if exists mensajes_insert on public.mensajes_internos;
create policy mensajes_insert on public.mensajes_internos for insert to authenticated
  with check (public.rol_actual() = 'admin' and remitente_correo = auth.jwt() ->> 'email');

-- Los destinatarios solo pueden marcar como leído (la columna se restringe abajo).
drop policy if exists mensajes_update on public.mensajes_internos;
create policy mensajes_update on public.mensajes_internos for update to authenticated
  using (destinatario_rol = public.rol_actual() or destinatario_rol = 'todos' or public.rol_actual() = 'admin')
  with check (destinatario_rol = public.rol_actual() or destinatario_rol = 'todos' or public.rol_actual() = 'admin');

revoke update on public.mensajes_internos from authenticated;
grant select, insert on public.mensajes_internos to authenticated;
grant update (leido) on public.mensajes_internos to authenticated;
