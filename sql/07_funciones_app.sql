-- FrontierCare CR · 07_funciones_app.sql · Editar un servicio y consulta de actividad
-- Requiere 01_schema.sql y 02_permisos.sql. Corre en una transacción.
-- Ejecutar este script no borra ni modifica ningún dato: solo crea dos funciones.

begin;

-- RF-04: edita una visita y su detalle en una sola operación.
-- Corre con los permisos de quien la llama, así que RLS sigue aplicando.
-- Cuando la app la usa, quita del detalle los ítems que el usuario desmarcó en esa visita.
-- Los datos del encabezado se reemplazan completos: un parámetro omitido queda en NULL,
-- incluida p_factura_url. No cambia el vehículo de la visita.
-- costo_item_crc se conserva en los ítems que siguen, salvo que p_items traiga otro valor.
create function public.editar_servicio(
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

  update public.maintenance_logs
     set fecha           = p_fecha,
         odometro_km     = p_odometro_km,
         taller          = p_taller,
         numero_factura  = p_numero_factura,
         costo_total_crc = p_costo_total_crc,
         factura_url     = p_factura_url,
         observaciones   = p_observaciones
   where id = p_log_id
     and vehicle_id = p_vehicle_id;

  if not found then
    raise exception 'La visita no existe o no tenés acceso.';
  end if;

  delete from public.maintenance_log_items li
   where li.log_id = p_log_id
     and not exists (select 1
                       from jsonb_to_recordset(p_items) as i (plan_id uuid)
                      where i.plan_id = li.plan_id);

  insert into public.maintenance_log_items as li (log_id, plan_id, marca_repuesto, costo_item_crc)
  select p_log_id, i.plan_id, i.marca_repuesto, i.costo_item_crc
    from jsonb_to_recordset(p_items)
      as i (plan_id uuid, marca_repuesto text, costo_item_crc numeric)
  on conflict (log_id, plan_id) do update
     set marca_repuesto = excluded.marca_repuesto,
         costo_item_crc = coalesce(excluded.costo_item_crc, li.costo_item_crc);

  return p_log_id;
end;
$$;

revoke all on function public.editar_servicio(uuid, uuid, date, int, jsonb, text, text, numeric, text, text)
  from public, anon;
grant execute on function public.editar_servicio(uuid, uuid, date, int, jsonb, text, text, numeric, text, text)
  to authenticated;

-- Para /api/health y el keep-alive. No lee tablas: es lo único que puede llamar el rol anon.
create function public.ping()
returns boolean language sql stable security invoker set search_path = '' as $$
  select true;
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

commit;

-- Control: debe salir ping = true.
select public.ping() as ping;
