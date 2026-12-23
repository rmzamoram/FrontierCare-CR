-- FrontierCare CR · 11_intervalos_mau.sql · Vuelve a los intervalos de Mau en los planes 9, 10, 12 y 13
-- Requiere 05_intervalos.sql. Corre en una transacción. No borra filas.
-- Deja sin efecto los cambios del 05. Fuente: notas de Mau (2026-12-23).
-- intervalo_verificado sigue en false: falta confirmarlos con el manual 2025.

begin;

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  -- Solo cambia un plan si todavía tiene el intervalo que cargó el 05.
  update public.maintenance_plans p
     set intervalo_km     = d.km_nuevo,
         intervalo_meses  = d.meses_nuevo,
         fuente_intervalo = 'Notas de Mau, 2026-12-23. Sin confirmar con el manual 2025.'
    from (values
      ( 9, 15000, 12, 30000, 24),
      (10, 30000, 12, 40000, 24),
      (12, 30000, 12, 50000, 48),
      (13,  5000, 12, 10000, 12)
    ) as d (orden, km_actual, meses_actual, km_nuevo, meses_nuevo)
   where p.orden = d.orden
     and p.intervalo_km = d.km_actual
     and p.intervalo_meses = d.meses_actual;

  get diagnostics v_filas = row_count;
  if v_filas <> 4 then
    raise exception 'Se esperaban 4 planes con los intervalos del 05 y hay %. Puede que el 05 no haya corrido o que este script ya haya corrido. No se cambió nada.', v_filas;
  end if;
end;
$$;

commit;

-- Control: 9 = 30000/24, 10 = 40000/24, 12 = 50000/48, 13 = 10000/12. Solo el 6 es opcional.
select orden, nombre, intervalo_km, intervalo_meses, intervalo_km_subsecuente,
       intervalo_meses_subsecuente, opcional, intervalo_verificado, fuente_intervalo
  from public.maintenance_plans
 order by orden;
