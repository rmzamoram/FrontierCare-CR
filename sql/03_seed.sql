-- FrontierCare CR · 03_seed.sql · Vehículo, 14 planes y catálogo de repuestos
-- Requiere 01, 02 y el usuario propietario ya creado en Supabase Auth.
-- Si el usuario ya tiene un vehículo, falla y no cambia nada.
--
-- Los 14 intervalos salen de la sección 5 del documento del proyecto.
-- NINGUNO está confirmado con el manual: todos quedan con intervalo_verificado = false.
-- Los repuestos quedan sin código OEM ni cantidad (NULL) y con verificado = false.

begin;

do $$
declare
  -- ===== DATOS DEL VEHÍCULO, dados por Mau el 2026-12-23 =====
  v_fecha_compra     date := '2024-12-25';  -- entrega del vehículo
  v_odometro_inicial int  := 0;             -- km al recibir el vehículo
  v_odometro_actual  int  := 29943;         -- km al 2026-12-23; actualizar si corre otro día
  v_email            text := null;          -- solo hace falta si hay más de un usuario en Auth
  -- ==========================================================
  v_user_id    uuid;
  v_vehicle_id uuid;
  v_usuarios   int;
  v_fuente     constant text := 'Documento del proyecto, sección 5. Sin confirmar con el manual.';
begin
  select count(*) into v_usuarios
    from auth.users u
   where v_email is null or lower(u.email) = lower(v_email);

  if v_usuarios <> 1 then
    raise exception 'Se esperaba 1 usuario en Auth y hay %. Creá el usuario o completá v_email.', v_usuarios;
  end if;

  select u.id into v_user_id
    from auth.users u
   where v_email is null or lower(u.email) = lower(v_email);

  if exists (select 1 from public.vehicles where user_id = v_user_id) then
    raise exception 'El usuario ya tiene un vehículo. No se cargó nada.';
  end if;

  insert into public.vehicles
    (user_id, marca, modelo, anio, motor, fecha_compra, odometro_inicial, odometro_actual)
  values
    (v_user_id, 'Nissan', 'Frontier S 4x4 AT', 2025, '2.5L YD25DDTi diésel',
     v_fecha_compra, v_odometro_inicial, v_odometro_actual)
  returning id into v_vehicle_id;

  insert into public.maintenance_plans
    (vehicle_id, orden, nombre, categoria, intervalo_km, intervalo_meses,
     intervalo_km_subsecuente, intervalo_meses_subsecuente,
     especificacion_oem, notas, intervalo_verificado, fuente_intervalo)
  select v_vehicle_id, d.orden, d.nombre, d.categoria, d.km, d.meses,
         d.km_sub, d.meses_sub, d.oem, d.notas, false, v_fuente
    from (values
      ( 1, 'Aceite de motor + filtro de aceite', 'Motor', 5000, 6, null::int, null::int, null::text, null::text),
      ( 2, 'Filtro de aire acondicionado (cabina)', 'Cabina', 10000, 12, null, null, null, null),
      ( 3, 'Filtro de aire del motor', 'Motor', 15000, 12, null, null, null, null),
      ( 4, 'Filtro de combustible', 'Combustible', 15000, 12, null, null, 'Original Nissan, diésel', 'Solo original Nissan.'),
      ( 5, 'Drenaje de agua del filtro de combustible', 'Combustible', 5000, 6, null, null, null, null),
      ( 6, 'Aditivo limpiador de inyectores diésel (Common Rail)', 'Combustible', 10000, 6, null, null, null, 'Agregar con tanque bajo y llenar.'),
      ( 7, 'Inspección de bornes de batería', 'Eléctrico', 10000, 12, null, null, null, 'Limpiar y aplicar grasa dieléctrica por fuera solo si hay sulfatación.'),
      ( 8, 'Limpieza de compartimento del motor', 'Motor', 5000, 6, null, null, null, 'En seco con sopladora o aire a baja presión, brocha suave y paño apenas húmedo. Evitar lavado a vapor o presión.'),
      ( 9, 'Líquido de frenos', 'Frenos y llantas', 30000, 24, null, null, null, null),
      (10, 'Aceite de diferenciales (delantero y trasero)', 'Transmisión', 40000, 24, null, null, null, null),
      (11, 'Aceite de caja de transferencia (Transfer)', 'Transmisión', 40000, 24, null, null, null, null),
      (12, 'Aceite de caja automática (ATF original)', 'Transmisión', 50000, 48, null, null, 'ATF original Nissan', 'Solo ATF original Nissan. Drenado/llenado por gravedad o nivelado por temperatura.'),
      (13, 'Rotación y balanceo de llantas + revisión de frenos', 'Frenos y llantas', 10000, 12, null, null, null, null),
      (14, 'Refrigerante (Long Life Coolant original)', 'Refrigeración', 150000, 96, 75000, 48, 'Long Life Coolant original, premezclado 50/50', 'Primer cambio: 150,000 km o 96 meses. Siguientes: 75,000 km o 48 meses. Solo premezclado 50/50 OEM.')
    ) as d (orden, nombre, categoria, km, meses, km_sub, meses_sub, oem, notas);

  -- Repuestos que se desprenden de los planes. Código, cantidad y marca: pendientes.
  insert into public.parts_catalog
    (plan_id, nombre_repuesto, tipo, solo_original, notas_compra)
  select p.id, d.nombre, d.tipo, d.solo_original, d.notas
    from (values
      ( 1, 'Aceite de motor', 'Fluido', false, null::text),
      ( 1, 'Filtro de aceite', 'Filtro', false, null),
      ( 2, 'Filtro de cabina', 'Filtro', false, null),
      ( 3, 'Filtro de aire del motor', 'Filtro', false, null),
      ( 4, 'Filtro de combustible diésel', 'Filtro', true, 'Solo original Nissan.'),
      ( 6, 'Aditivo limpiador de inyectores diésel', 'Aditivo', false, 'Para sistema Common Rail.'),
      ( 7, 'Grasa dieléctrica', 'Consumible', false, 'Solo si hay sulfatación en los bornes.'),
      ( 9, 'Líquido de frenos', 'Fluido', false, null),
      (10, 'Aceite de diferenciales', 'Fluido', false, 'Confirmar si delantero y trasero usan la misma especificación.'),
      (11, 'Aceite de caja de transferencia', 'Fluido', false, null),
      (12, 'ATF original Nissan', 'Fluido', true, 'Solo ATF original Nissan.'),
      (14, 'Long Life Coolant premezclado 50/50', 'Fluido', true, 'Solo premezclado 50/50 OEM.')
    ) as d (orden, nombre, tipo, solo_original, notas)
    join public.maintenance_plans p
      on p.vehicle_id = v_vehicle_id and p.orden = d.orden;
end;
$$;

commit;

-- Control: deben salir 14 filas, todas con intervalo_verificado = false.
select p.orden, p.nombre, p.intervalo_km, p.intervalo_meses,
       p.intervalo_km_subsecuente, p.intervalo_meses_subsecuente,
       p.intervalo_verificado, count(c.id) as repuestos
  from public.maintenance_plans p
  left join public.parts_catalog c on c.plan_id = p.id
 group by p.id
 order by p.orden;
