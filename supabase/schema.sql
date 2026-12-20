-- Gastos Familia — esquema Supabase (Postgres)
-- Ejecuta todo en el SQL Editor de Supabase.

create extension if not exists pgcrypto;

create table if not exists public.divisiones (
  id int generated always as identity primary key,
  nombre text not null unique,
  tipo text not null default 'familia' check (tipo in ('familia','negocio','otro')),
  orden int not null default 0
);

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  division_id int references public.divisiones(id),
  creado timestamptz not null default now()
);

create table if not exists public.categorias (
  id int generated always as identity primary key,
  nombre text not null unique,
  tipo text not null default 'gasto' check (tipo in ('gasto','ingreso')),
  es_sistema boolean not null default false
);

create table if not exists public.transacciones (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('gasto','ingreso')),
  monto numeric(12,2) not null check (monto > 0),
  categoria_id int not null references public.categorias(id),
  division_id int not null references public.divisiones(id),
  fecha date not null,
  nota text,
  creado_por uuid references auth.users(id),
  creado timestamptz not null default now()
);

create table if not exists public.presupuestos (
  division_id int not null references public.divisiones(id),
  categoria_id int not null references public.categorias(id),
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  monto numeric(12,2) not null check (monto >= 0),
  primary key (division_id, categoria_id, mes)
);

create table if not exists public.creditos (
  id int generated always as identity primary key,
  division_id int not null references public.divisiones(id),
  deudor text not null,
  monto numeric(12,2) not null check (monto > 0),
  tasa_mensual numeric(6,4) not null default 0,
  cuota numeric(12,2),
  fecha_inicio date not null,
  fecha_fin date not null,
  cota numeric(12,2),
  creado timestamptz not null default now()
);

create table if not exists public.gastos_fijos (
  id int generated always as identity primary key,
  division_id int not null references public.divisiones(id),
  concepto text not null,
  categoria_id int not null references public.categorias(id),
  monto numeric(12,2) not null check (monto > 0),
  dia_pago int not null default 1 check (dia_pago between 1 and 31),
  credito_id int references public.creditos(id) on delete set null,
  activo boolean not null default true
);

create table if not exists public.pagos_programados (
  gasto_fijo_id int not null references public.gastos_fijos(id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  transaccion_id bigint references public.transacciones(id) on delete set null,
  omitido boolean not null default false,
  primary key (gasto_fijo_id, mes)
);

create table if not exists public.suscripciones (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  token text not null unique,
  creado timestamptz not null default now()
);

create table if not exists public.avisos_enviados (
  gasto_fijo_id int not null references public.gastos_fijos(id) on delete cascade,
  mes text not null,
  enviado timestamptz not null default now(),
  primary key (gasto_fijo_id, mes)
);

-- Perfil automático al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, division_id)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nombre',''), split_part(new.email,'@',1)),
    case
      when nullif(new.raw_user_meta_data->>'division_id','') is not null
       and exists (select 1 from public.divisiones d where d.id = (new.raw_user_meta_data->>'division_id')::int)
        then (select d.id from public.divisiones d where d.id = (new.raw_user_meta_data->>'division_id')::int)
      else (select d.id from public.divisiones d order by d.orden, d.id limit 1)
    end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Seguridad: la familia (usuarios autenticados) comparte datos.
alter table public.divisiones enable row level security;
alter table public.categorias enable row level security;
alter table public.transacciones enable row level security;
alter table public.presupuestos enable row level security;
alter table public.creditos enable row level security;
alter table public.gastos_fijos enable row level security;
alter table public.pagos_programados enable row level security;
alter table public.suscripciones enable row level security;
alter table public.avisos_enviados enable row level security;

create policy "divisiones_all" on public.divisiones for all to authenticated using (true) with check (true);
create policy "categorias_all" on public.categorias for all to authenticated using (true) with check (true);
create policy "transacciones_all" on public.transacciones for all to authenticated using (true) with check (true);
create policy "presupuestos_all" on public.presupuestos for all to authenticated using (true) with check (true);
create policy "creditos_all" on public.creditos for all to authenticated using (true) with check (true);
create policy "gastos_fijos_all" on public.gastos_fijos for all to authenticated using (true) with check (true);
create policy "pagos_programados_all" on public.pagos_programados for all to authenticated using (true) with check (true);

create policy "perfiles_sel" on public.perfiles for select to authenticated
  using (id = auth.uid());
create policy "perfiles_upd" on public.perfiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "suscripciones_propias" on public.suscripciones for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- avisos_enviados solo usa el servicio (cron), no el navegador.

-- Datos iniciales
insert into public.divisiones (nombre, tipo, orden) values
  ('Familia', 'familia', 1),
  ('Negocios pequeños', 'negocio', 2)
on conflict (nombre) do nothing;

insert into public.categorias (nombre, tipo, es_sistema) values
  ('Supermercado', 'gasto', true),
  ('Restaurantes', 'gasto', true),
  ('Servicios', 'gasto', true),
  ('Transporte', 'gasto', true),
  ('Vivienda', 'gasto', true),
  ('Salud', 'gasto', true),
  ('Ocio', 'gasto', true),
  ('Educación', 'gasto', true),
  ('Otros', 'gasto', true),
  ('Salario', 'ingreso', true),
  ('Freelance', 'ingreso', true),
  ('Inversiones', 'ingreso', true),
  ('Otros ingresos', 'ingreso', true)
on conflict (nombre) do nothing;
