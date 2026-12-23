-- FrontierCare CR · 05_intervalos.sql · Intervalos más exigentes en los planes 9, 10, 12 y 13
-- Requiere 03_seed.sql. Corre en una transacción. No borra filas.
-- Decisión de Mau (2026-12-23): "Usar los más exigentes".
-- intervalo_verificado sigue en false: falta el manual 2025 del vehículo.

begin;

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  -- Solo cambia un plan si todavía tiene el intervalo original del documento.
  update public.maintenance_plans p
     set intervalo_km     = d.km_nuevo,
         intervalo_meses  = d.meses_nuevo,
         fuente_intervalo = d.fuente
    from (values
      ( 9, 30000, 24, 15000, 12, 'Pauta Nissan Sudáfrica, Navara 2.5 diésel, uso severo. Sin confirmar con el manual 2025.'),
      (10, 40000, 24, 30000, 12, 'Pauta Nissan Sudáfrica, Navara 2.5 diésel, uso severo. Sin confirmar con el manual 2025.'),
      (12, 50000, 48, 30000, 12, 'Pauta Nissan Sudáfrica, Navara 2.5 diésel, uso severo. Sin confirmar con el manual 2025.'),
      (13, 10000, 12,  5000, 12, 'Km: manual Nissan D23 en español 2016, p. 8-52 (rotación en 4x4). Meses: documento del proyecto. Sin confirmar con el manual 2025.')
    ) as d (orden, km_actual, meses_actual, km_nuevo, meses_nuevo, fuente)
   where p.orden = d.orden
     and p.intervalo_km = d.km_actual
     and p.intervalo_meses = d.meses_actual;

  get diagnostics v_filas = row_count;
  if v_filas <> 4 then
    raise exception 'Se esperaban 4 planes con el intervalo original y hay %. No se cambió nada.', v_filas;
  end if;
end;
$$;

commit;

-- Control: 9 = 15000/12, 10 = 30000/12, 12 = 30000/12, 13 = 5000/12.
select orden, nombre, intervalo_km, intervalo_meses, intervalo_verificado, fuente_intervalo
  from public.maintenance_plans
 order by orden;
