-- FrontierCare CR · 13_plazo_diferenciales_transfer.sql
-- Diferenciales (plan 10) y transfer (plan 11): el plazo pasa de 24 a 48 meses. Siguen en 40,000 km.
-- Requiere 11_intervalos_mau.sql. Corre en una transacción. No borra filas.
-- Es una recomendación: Mau decide si lo corre.
-- intervalo_verificado sigue en false: falta confirmarlo con el manual 2025.

begin;

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  update public.maintenance_plans
     set intervalo_meses  = 48,
         fuente_intervalo = 'Km: notas de Mau. Meses: pauta Nissan Sudáfrica, Navara 2.5 diésel, uso normal (60,000 km / 48 meses). Sin confirmar con el manual 2025.'
   where orden in (10, 11)
     and intervalo_km = 40000
     and intervalo_meses = 24;

  get diagnostics v_filas = row_count;
  if v_filas <> 2 then
    raise exception 'Se esperaban 2 planes en 40000 km / 24 meses y hay %. Puede que falte correr el 11 o que este script ya haya corrido. No se cambió nada.', v_filas;
  end if;
end;
$$;

commit;

-- Control: planes 10 y 11 = 40000 / 48.
select orden, nombre, intervalo_km, intervalo_meses, intervalo_verificado, fuente_intervalo
  from public.maintenance_plans
 order by orden;
