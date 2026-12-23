-- FrontierCare CR · 10_talleres.sql · Quién hizo los cinco servicios anteriores
-- Requiere 09_historial_estimado.sql. Corre en una transacción. No borra filas.
-- Solo completa el taller donde está vacío: no pisa lo que se haya corregido desde la app.
-- Correrlo dos veces no cambia nada más.

begin;

do $$
begin
  if not exists (
    select 1 from public.maintenance_logs
     where id in ('de5f1815-1687-428f-be18-0ce98a0ed542',
                  'eae82e00-2694-423a-8c90-38a0432862f7',
                  '55133329-049e-42b0-b649-8ad3d73803c1',
                  'b059f929-46f3-4aee-a4d0-39f9b5464bad',
                  'e4acd5bd-dcf7-4952-8cf3-07162dde00d2')
  ) then
    raise exception 'No están las visitas estimadas. Corré primero 09_historial_estimado.sql. No se cambió nada.';
  end if;

  update public.maintenance_logs l
     set taller = d.taller
    from (values
      ('de5f1815-1687-428f-be18-0ce98a0ed542'::uuid, 'Los Conejos'),    --  5,000 km
      ('eae82e00-2694-423a-8c90-38a0432862f7'::uuid, 'Los Conejos'),    -- 10,000 km
      ('55133329-049e-42b0-b649-8ad3d73803c1'::uuid, 'Los Conejos'),    -- 15,000 km
      ('b059f929-46f3-4aee-a4d0-39f9b5464bad'::uuid, 'Los Conejos'),    -- 20,000 km
      ('e4acd5bd-dcf7-4952-8cf3-07162dde00d2'::uuid, 'Hecho por mí')    -- 25,000 km
    ) as d (id, taller)
   where l.id = d.id
     and (l.taller is null or btrim(l.taller) = '');
end;
$$;

commit;

-- Control: 5,000 a 20,000 km = Los Conejos; 25,000 km = Hecho por mí.
select fecha, odometro_km, taller, observaciones
  from public.maintenance_logs
 order by odometro_km;
