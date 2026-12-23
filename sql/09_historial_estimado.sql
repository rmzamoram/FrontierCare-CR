-- FrontierCare CR · 09_historial_estimado.sql · Los cinco servicios anteriores al uso de la app
-- Requiere 01 a 08. Corre en una transacción. No borra filas ni cambia el odómetro actual.
-- Fechas y kilometrajes ESTIMADOS a partir de lo que recuerda Mau (2026-12-23).
-- Correrlo dos veces no duplica visitas ni pisa las que se hayan corregido desde la app.
-- No depende del usuario de sesión: usa el único vehículo cargado.

begin;

do $$
declare
  v_vehicle_id uuid;
  v_nota constant text := 'Fecha y kilometraje estimados: registro reconstruido de memoria el 2026-12-23.';
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cargó nada.';
  end if;

  -- Con un odómetro de 25,000 km o más, estas visitas no lo modifican.
  select id into v_vehicle_id from public.vehicles where odometro_actual >= 25000;
  if v_vehicle_id is null then
    raise exception 'El odómetro actual está vacío o es menor a 25000. Corregilo primero. No se cargó nada.';
  end if;

  -- Los id fijos evitan duplicar. El detalle se carga solo para las visitas nuevas.
  with datos (id, km, fecha, planes, extra) as (
    values
      ('de5f1815-1687-428f-be18-0ce98a0ed542'::uuid,  5000, date '2025-03-25', array[1, 2],    null::text),
      ('eae82e00-2694-423a-8c90-38a0432862f7'::uuid, 10000, date '2025-07-21', array[1],       null),
      ('55133329-049e-42b0-b649-8ad3d73803c1'::uuid, 15000, date '2025-11-15', array[1, 2],    null),
      ('b059f929-46f3-4aee-a4d0-39f9b5464bad'::uuid, 20000, date '2026-03-13', array[1, 3, 4], null),
      ('e4acd5bd-dcf7-4952-8cf3-07162dde00d2'::uuid, 25000, date '2026-07-08', array[1, 2],    'Incluyó cambio de arandela.')
  ), nuevas as (
    insert into public.maintenance_logs (id, vehicle_id, fecha, odometro_km, observaciones)
    select d.id, v_vehicle_id, d.fecha, d.km, concat_ws(' ', v_nota, d.extra)
      from datos d
     where not exists (select 1 from public.maintenance_logs l
                        where l.vehicle_id = v_vehicle_id and l.odometro_km = d.km)
    on conflict (id) do nothing
    returning id
  )
  insert into public.maintenance_log_items (log_id, plan_id)
  select n.id, p.id
    from nuevas n
    join datos d on d.id = n.id
    join public.maintenance_plans p
      on p.vehicle_id = v_vehicle_id and p.orden = any (d.planes);
end;
$$;

commit;

-- Control: 5 visitas con planes 1,2 / 1 / 1,2 / 1,3,4 / 1,2 y el odómetro actual sin cambios.
select l.fecha, l.odometro_km,
       string_agg(p.orden::text, ', ' order by p.orden) as planes,
       l.costo_total_crc, l.observaciones, v.odometro_actual, v.fecha_compra
  from public.maintenance_logs l
  join public.vehicles v on v.id = l.vehicle_id
  left join public.maintenance_log_items i on i.log_id = l.id
  left join public.maintenance_plans p on p.id = i.plan_id
 group by l.id, v.id
 order by l.odometro_km;
