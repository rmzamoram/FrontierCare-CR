-- FrontierCare CR · 01_schema.sql · Tablas, índices, funciones y triggers
-- Orden: 01_schema.sql -> 02_permisos.sql -> 03_seed.sql
-- Corre en una transacción: si algo falla, no queda nada a medias.
-- Si una tabla ya existe, falla sin modificarla.

begin;

create table public.vehicles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete restrict,
  marca            text not null,
  modelo           text not null,
  anio             int  not null check (anio between 1980 and 2100),
  motor            text,
  fecha_compra     date,
  odometro_inicial int check (odometro_inicial >= 0),
  odometro_actual  int check (odometro_actual >= 0),
  updated_at       timestamptz not null default now(),
  constraint vehicles_odometro_coherente check (odometro_actual >= odometro_inicial)
);
create index vehicles_user_id_idx on public.vehicles (user_id);

comment on column public.vehicles.fecha_compra is
  'Base de tiempo para el primer vencimiento de un plan sin servicios registrados. NULL = dato pendiente.';
comment on column public.vehicles.odometro_inicial is
  'Km al recibir el vehículo. Base de km para el primer vencimiento. NULL = dato pendiente.';
comment on column public.vehicles.odometro_actual is
  'NULL = dato pendiente. No usar 0 como sustituto: daría vencimientos falsos.';

create table public.maintenance_plans (
  id                          uuid primary key default gen_random_uuid(),
  vehicle_id                  uuid not null references public.vehicles (id) on delete restrict,
  orden                       smallint not null check (orden > 0),
  nombre                      text not null,
  categoria                   text not null,
  intervalo_km                int  not null check (intervalo_km > 0),
  intervalo_meses             int  not null check (intervalo_meses > 0),
  intervalo_km_subsecuente    int  check (intervalo_km_subsecuente > 0),
  intervalo_meses_subsecuente int  check (intervalo_meses_subsecuente > 0),
  especificacion_oem          text,
  notas                       text,
  intervalo_verificado        boolean not null default false,
  fuente_intervalo            text,
  constraint maintenance_plans_orden_unico unique (vehicle_id, orden),
  constraint maintenance_plans_subsecuentes_juntos
    check ((intervalo_km_subsecuente is null) = (intervalo_meses_subsecuente is null)),
  constraint maintenance_plans_verificado_con_fuente
    check (not intervalo_verificado or fuente_intervalo is not null)
);

comment on column public.maintenance_plans.orden is
  'Número del plan en la sección 5 del documento (1 a 14).';
comment on column public.maintenance_plans.intervalo_verificado is
  'true solo si el intervalo se confirmó con el manual del vehículo.';

create table public.maintenance_logs (
  id              uuid primary key default gen_random_uuid(),
  vehicle_id      uuid not null references public.vehicles (id) on delete restrict,
  fecha           date not null,
  odometro_km     int  not null check (odometro_km >= 0),
  taller          text,
  numero_factura  text,
  costo_total_crc numeric(12,2) check (costo_total_crc >= 0),
  factura_url     text,
  observaciones   text,
  created_at      timestamptz not null default now()
);
create index maintenance_logs_vehicle_fecha_idx
  on public.maintenance_logs (vehicle_id, fecha desc);

comment on column public.maintenance_logs.factura_url is
  'Ruta dentro del bucket privado facturas: <vehicle_id>/<log_id>/<archivo>. No guardar la URL firmada, porque vence.';

-- Al eliminar una visita desde la app (RF-04) se elimina también su detalle.
create table public.maintenance_log_items (
  id             uuid primary key default gen_random_uuid(),
  log_id         uuid not null references public.maintenance_logs (id) on delete cascade,
  plan_id        uuid not null references public.maintenance_plans (id) on delete restrict,
  marca_repuesto text,
  costo_item_crc numeric(12,2) check (costo_item_crc >= 0),
  constraint maintenance_log_items_plan_unico unique (log_id, plan_id)
);
create index maintenance_log_items_plan_id_idx on public.maintenance_log_items (plan_id);

create table public.parts_catalog (
  id                uuid primary key default gen_random_uuid(),
  plan_id           uuid not null references public.maintenance_plans (id) on delete restrict,
  nombre_repuesto   text not null,
  tipo              text not null check (tipo in ('Filtro', 'Fluido', 'Aditivo', 'Consumible')),
  codigo_oem        text,
  marca_recomendada text,
  cantidad          numeric(8,2) check (cantidad > 0),
  unidad            text,
  solo_original     boolean not null default false,
  notas_compra      text,
  verificado        boolean not null default false,
  fuente            text,
  constraint parts_catalog_repuesto_unico unique (plan_id, nombre_repuesto),
  constraint parts_catalog_cantidad_con_unidad check ((cantidad is null) = (unidad is null)),
  constraint parts_catalog_verificado_con_fuente check (not verificado or fuente is not null)
);

comment on column public.parts_catalog.verificado is
  'true solo si código y cantidad se confirmaron con una fuente. NULL en código o cantidad = pendiente.';

-- vehicles.updated_at
create function public.vehicles_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function public.vehicles_set_updated_at();

-- RF-03: el servicio sube el odómetro actual solo si su kilometraje es mayor.
-- Nunca lo baja: si se corrige un km mal digitado, el odómetro se ajusta a mano.
create function public.maintenance_logs_subir_odometro()
returns trigger language plpgsql set search_path = '' as $$
begin
  update public.vehicles
     set odometro_actual = new.odometro_km
   where id = new.vehicle_id
     and (odometro_actual is null or odometro_actual < new.odometro_km)
     and (odometro_inicial is null or odometro_inicial <= new.odometro_km);
  return new;
end;
$$;

create trigger maintenance_logs_subir_odometro
  after insert or update of odometro_km on public.maintenance_logs
  for each row execute function public.maintenance_logs_subir_odometro();

-- RF-03: guarda la visita y su detalle en una sola operación (RPC desde la app).
-- Corre con los permisos de quien la llama, así que RLS sigue aplicando.
-- p_items: [{"plan_id": "...", "marca_repuesto": "...", "costo_item_crc": 0}], con al menos un ítem.
-- p_log_id: la app lo genera antes, para subir la factura a <vehicle_id>/<log_id>/<archivo>.
create function public.registrar_servicio(
  p_log_id          uuid,
  p_vehicle_id      uuid,
  p_fecha           date,
  p_odometro_km     int,
  p_items           jsonb,
  p_taller          text    default null,
  p_numero_factura  text    default null,
  p_costo_total_crc numeric default null,
  p_factura_url     text    default null,
  p_observaciones   text    default null
)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El servicio necesita al menos un ítem.';
  end if;

  insert into public.maintenance_logs
    (id, vehicle_id, fecha, odometro_km, taller, numero_factura,
     costo_total_crc, factura_url, observaciones)
  values
    (p_log_id, p_vehicle_id, p_fecha, p_odometro_km, p_taller, p_numero_factura,
     p_costo_total_crc, p_factura_url, p_observaciones);

  insert into public.maintenance_log_items (log_id, plan_id, marca_repuesto, costo_item_crc)
  select p_log_id, i.plan_id, i.marca_repuesto, i.costo_item_crc
    from jsonb_to_recordset(p_items)
      as i (plan_id uuid, marca_repuesto text, costo_item_crc numeric);

  return p_log_id;
end;
$$;

-- RLS queda activo desde ya. Sin las políticas de 02, la app no lee ni escribe nada.
alter table public.vehicles              enable row level security;
alter table public.maintenance_plans     enable row level security;
alter table public.maintenance_logs      enable row level security;
alter table public.maintenance_log_items enable row level security;
alter table public.parts_catalog         enable row level security;

commit;
