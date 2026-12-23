-- FrontierCare CR · 02_permisos.sql · Permisos, políticas RLS y bucket de facturas
-- Requiere 01_schema.sql. Corre en una transacción.
-- Solo vehicles tiene user_id: las otras cuatro tablas validan al dueño a través del vehículo.

begin;

-- ---------- Permisos por tabla ----------
-- Se quitan los permisos por defecto (varían según la fecha del proyecto de Supabase)
-- y se otorgan solo los que usa la app. El rol anon queda sin acceso.
revoke all on public.vehicles, public.maintenance_plans, public.maintenance_logs,
              public.maintenance_log_items, public.parts_catalog
  from anon, authenticated;

grant select, update on public.vehicles          to authenticated;
grant select         on public.maintenance_plans to authenticated;
grant select         on public.parts_catalog     to authenticated;
-- delete: lo exige RF-04 ("editar o eliminar registros").
grant select, insert, update, delete on public.maintenance_logs      to authenticated;
grant select, insert, update, delete on public.maintenance_log_items to authenticated;

revoke all on function public.registrar_servicio(uuid, uuid, date, int, jsonb, text, text, numeric, text, text)
  from public, anon;
grant execute on function public.registrar_servicio(uuid, uuid, date, int, jsonb, text, text, numeric, text, text)
  to authenticated;

-- ---------- vehicles ----------
create policy vehicles_select on public.vehicles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy vehicles_update on public.vehicles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------- maintenance_plans ----------
create policy maintenance_plans_select on public.maintenance_plans
  for select to authenticated
  using (vehicle_id in (select v.id from public.vehicles v
                         where v.user_id = (select auth.uid())));

-- ---------- parts_catalog ----------
create policy parts_catalog_select on public.parts_catalog
  for select to authenticated
  using (plan_id in (select p.id
                       from public.maintenance_plans p
                       join public.vehicles v on v.id = p.vehicle_id
                      where v.user_id = (select auth.uid())));

-- ---------- maintenance_logs ----------
create policy maintenance_logs_all on public.maintenance_logs
  for all to authenticated
  using (vehicle_id in (select v.id from public.vehicles v
                         where v.user_id = (select auth.uid())))
  with check (vehicle_id in (select v.id from public.vehicles v
                              where v.user_id = (select auth.uid())));

-- ---------- maintenance_log_items ----------
-- Al escribir, el plan debe ser del mismo vehículo que la visita.
create policy maintenance_log_items_all on public.maintenance_log_items
  for all to authenticated
  using (log_id in (select l.id
                      from public.maintenance_logs l
                      join public.vehicles v on v.id = l.vehicle_id
                     where v.user_id = (select auth.uid())))
  with check (exists (select 1
                        from public.maintenance_logs l
                        join public.maintenance_plans p on p.vehicle_id = l.vehicle_id
                        join public.vehicles v on v.id = l.vehicle_id
                       where l.id = maintenance_log_items.log_id
                         and p.id = maintenance_log_items.plan_id
                         and v.user_id = (select auth.uid())));

-- ---------- Storage: bucket privado facturas ----------
-- Límite de 10 MB y tipos de archivo: criterio propio, el documento no los define.
-- Si el bucket ya existe, el script falla y no cambia nada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('facturas', 'facturas', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']);

-- La primera carpeta de la ruta es el id del vehículo: <vehicle_id>/<log_id>/<archivo>
create policy facturas_select on storage.objects
  for select to authenticated
  using (bucket_id = 'facturas'
         and (storage.foldername(name))[1] in
             (select v.id::text from public.vehicles v where v.user_id = (select auth.uid())));

create policy facturas_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'facturas'
              and (storage.foldername(name))[1] in
                  (select v.id::text from public.vehicles v where v.user_id = (select auth.uid())));

-- Permite que la app quite la factura de un registro eliminado o reemplazado.
create policy facturas_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'facturas'
         and (storage.foldername(name))[1] in
             (select v.id::text from public.vehicles v where v.user_id = (select auth.uid())));

commit;
