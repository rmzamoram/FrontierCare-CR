-- FrontierCare CR · 04_repuestos.sql · Completa el catálogo de repuestos
-- Requiere 03_seed.sql. Corre en una transacción. No borra filas ni cambia intervalos.
-- Separa el aceite de diferenciales en dos repuestos: trasero y delantero.
--
-- NADA de esto está confirmado con el manual 2025 de Costa Rica ni con el VIN:
-- todo queda con verificado = false. NULL en código o cantidad = pendiente.
-- Fuentes: manuales Nissan D23 en español (2016) y de Tailandia (2014), vendedores y catálogos.

begin;

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  -- Solo toca las filas del seed que nadie completó todavía (fuente IS NULL).
  update public.parts_catalog c
     set nombre_repuesto = d.nombre_nuevo,
         codigo_oem      = d.codigo,
         cantidad        = d.cantidad,
         unidad          = d.unidad,
         notas_compra    = d.notas,
         fuente          = d.fuente
    from (values
      ( 1, 'Aceite de motor', 'Aceite de motor', null::text, 6.7::numeric, 'L',
        '5W-30, API SL/SM/SN. Cantidad con cambio de filtro; Tailandia indica 6.9 L. Si tiene filtro de partículas, confirmar la especificación.', 'Manual Nissan D23 en español, 2016'),
      ( 1, 'Filtro de aceite', 'Filtro de aceite', '15208-BN30A', 1, 'unidad',
        'Alterno: 15208-EB70D. Validar con el VIN antes de comprar. Cantidad inferida.', 'Vendedor'),
      ( 2, 'Filtro de cabina', 'Filtro de cabina', null, 1, 'unidad',
        'Dos códigos posibles, sin resolver: 27277-4JA0B y 27277-5JJ0A. Validar con el VIN antes de comprar.', 'Vendedor y pauta de Chile'),
      ( 3, 'Filtro de aire del motor', 'Filtro de aire del motor', '16546-4JA1B', 1, 'unidad',
        'Cruza con 4JM1A y 4KV0A. Validar con el VIN antes de comprar.', 'Catálogo'),
      ( 4, 'Filtro de combustible diésel', 'Filtro de combustible diésel', '16403-4KV0A', 1, 'unidad',
        'Solo original Nissan. Validar con el VIN antes de comprar. Cantidad inferida.', 'Vendedor'),
      ( 9, 'Líquido de frenos', 'Líquido de frenos', null, null, null,
        'DOT 3. Cantidad pendiente: Chile indica 2.0 L, pero para otro motor.', 'Manual Nissan D23 en español, 2016'),
      (10, 'Aceite de diferenciales', 'Aceite de diferencial trasero', null, 2.85, 'L',
        '75W-90 sintético GL-5 Super-S. No es el mismo aceite del delantero.', 'Manual Nissan D23 en español, 2016'),
      (11, 'Aceite de caja de transferencia', 'Aceite de caja de transferencia', null, null, null,
        'Nissan ATF D3M. Cantidad pendiente.', 'Manual Nissan D23 Tailandia, 2014'),
      (12, 'ATF original Nissan', 'ATF original Nissan', null, null, null,
        'Solo ATF original Nissan: Matic S. Cantidad pendiente.', 'Manual Nissan D23 en español, 2016'),
      (14, 'Long Life Coolant premezclado 50/50', 'Long Life Coolant premezclado 50/50', null, 10.6, 'L',
        'Refrigerante Nissan azul. Cantidad con depósito. La premezcla 50/50 sale del documento del proyecto y no se comprobó.', 'Manual Nissan D23 en español, 2016')
    ) as d (orden, nombre_actual, nombre_nuevo, codigo, cantidad, unidad, notas, fuente)
    join public.maintenance_plans p on p.orden = d.orden
   where c.plan_id = p.id
     and c.nombre_repuesto = d.nombre_actual
     and c.fuente is null
     and not c.verificado;

  get diagnostics v_filas = row_count;
  if v_filas <> 10 then
    raise exception 'Se esperaban 10 repuestos sin completar y hay %. No se cambió nada.', v_filas;
  end if;

  insert into public.parts_catalog
    (plan_id, nombre_repuesto, tipo, solo_original, notas_compra, fuente)
  select p.id, 'Aceite de diferencial delantero', 'Fluido', false,
         '80W-90 GL-5. No es el mismo aceite del trasero. Cantidad pendiente: Chile indica 0.9 L, pero para otro motor.',
         'Manual Nissan D23 Tailandia, 2014'
    from public.maintenance_plans p
   where p.orden = 10;
end;
$$;

commit;

-- Control: deben salir 13 filas, todas con verificado = false.
select p.orden, c.nombre_repuesto, c.codigo_oem, c.cantidad, c.unidad, c.fuente, c.verificado
  from public.parts_catalog c
  join public.maintenance_plans p on p.id = c.plan_id
 order by p.orden, c.nombre_repuesto;
