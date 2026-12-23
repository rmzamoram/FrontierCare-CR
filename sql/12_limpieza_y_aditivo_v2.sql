-- FrontierCare CR · 12_limpieza_y_aditivo_v2.sql
-- Reemplaza a 12_limpieza_y_aditivo.sql: sirve tanto si ese ya corrió como si no. No correr el anterior después.
-- 1) Agrega la limpieza del compartimento del motor (plan 8) a las cinco visitas estimadas.
--    La de 25,000 km fue a vapor; quita la nota de hidrolavadora de la de 20,000 km si está.
-- 2) El aditivo de inyectores (plan 6) deja de ser opcional: 10,000 km o 6 meses.
-- Requiere 06 y 09. Corre en una transacción. No borra filas ni toca otras visitas.
-- Correrlo dos veces no duplica nada. Fuente: Mau, 2026-12-23.

begin;

do $$
declare
  v_visitas constant uuid[] := array[
    'de5f1815-1687-428f-be18-0ce98a0ed542',   --  5,000 km
    'eae82e00-2694-423a-8c90-38a0432862f7',   -- 10,000 km
    '55133329-049e-42b0-b649-8ad3d73803c1',   -- 15,000 km
    'b059f929-46f3-4aee-a4d0-39f9b5464bad',   -- 20,000 km
    'e4acd5bd-dcf7-4952-8cf3-07162dde00d2'    -- 25,000 km
  ]::uuid[];
  v_filas int;
begin
  if not exists (select 1 from public.maintenance_logs where id = any (v_visitas)) then
    raise exception 'No están las visitas estimadas. Corré primero 09_historial_estimado.sql. No se cambió nada.';
  end if;

  insert into public.maintenance_log_items (log_id, plan_id)
  select l.id, p.id
    from public.maintenance_logs l
    join public.maintenance_plans p on p.vehicle_id = l.vehicle_id and p.orden = 8
   where l.id = any (v_visitas)
  on conflict (log_id, plan_id) do nothing;

  -- Quita solo la frase que agregó la versión anterior; el resto de la nota queda igual.
  update public.maintenance_logs
     set observaciones = replace(observaciones,
           ' Limpieza del motor hecha con hidrolavadora, según recuerda Mau (visita aproximada).', '')
   where id = 'b059f929-46f3-4aee-a4d0-39f9b5464bad'
     and observaciones like '%Limpieza del motor hecha con hidrolavadora, según recuerda Mau (visita aproximada).%';

  update public.maintenance_logs
     set observaciones = concat_ws(' ', observaciones, 'Limpieza del motor hecha a vapor.')
   where id = 'e4acd5bd-dcf7-4952-8cf3-07162dde00d2'
     and coalesce(observaciones, '') not like '%Limpieza del motor hecha a vapor.%';

  -- La advertencia del manual se conserva; solo se quita la palabra "Opcional".
  update public.maintenance_plans
     set opcional         = false,
         notas            = replace(notas, 'Opcional: el manual', 'Preventivo, por decisión de Mau. El manual'),
         fuente_intervalo = 'Notas de Mau, 2026-12-23: cada 5,000 a 10,000 km o 6 meses. Se usa el tope. Sin confirmar con el manual 2025.'
   where orden = 6
     and intervalo_km = 10000
     and intervalo_meses = 6;

  get diagnostics v_filas = row_count;
  if v_filas <> 1 then
    raise exception 'El plan 6 no tiene el intervalo esperado (10000 km / 6 meses). No se cambió nada.';
  end if;
end;
$$;

commit;

-- Control: la limpieza (8) en las cinco visitas estimadas, nota a vapor solo en 25,000 km, y el plan 6 con opcional = false.
select l.fecha, l.odometro_km,
       string_agg(p.orden::text, ', ' order by p.orden) as planes,
       l.observaciones,
       (select a.opcional from public.maintenance_plans a
         where a.vehicle_id = l.vehicle_id and a.orden = 6) as aditivo_opcional
  from public.maintenance_logs l
  left join public.maintenance_log_items i on i.log_id = l.id
  left join public.maintenance_plans p on p.id = i.plan_id
 group by l.id
 order by l.odometro_km;
