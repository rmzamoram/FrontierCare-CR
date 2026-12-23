-- FrontierCare CR · 06_plan_opcional.sql · Plan 6 (aditivo de inyectores) opcional
-- Requiere 03_seed.sql. Corre en una transacción. No borra filas ni objetos.
-- Un plan opcional se puede registrar y conserva su historial, pero no genera
-- vencimiento ni cuenta como Vencido, Próximo o Al día.

begin;

alter table public.maintenance_plans
  add column opcional boolean not null default false;

comment on column public.maintenance_plans.opcional is
  'true = se puede registrar, pero la app no calcula ni avisa su vencimiento.';

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  update public.maintenance_plans
     set opcional = true,
         notas = concat_ws(' ', notas, 'Opcional: el manual Nissan D23 en español (2016, p. 9-7) no recomienda aditivos de postventa.')
   where orden = 6;

  get diagnostics v_filas = row_count;
  if v_filas <> 1 then
    raise exception 'Se esperaba 1 plan con orden 6 y hay %. No se cambió nada.', v_filas;
  end if;
end;
$$;

commit;

-- Control: solo el plan 6 debe salir con opcional = true.
select orden, nombre, opcional, notas
  from public.maintenance_plans
 order by orden;
