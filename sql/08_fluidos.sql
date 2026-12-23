-- FrontierCare CR · 08_fluidos.sql · Cantidades y códigos de fluidos que faltaban
-- Requiere 04_repuestos.sql. Corre en una transacción. No borra filas.
--
-- Todo queda con verificado = false. Los códigos salen de la tabla de lubricantes de
-- Nissan Europa 2017: falta confirmar si aplican en Costa Rica. Las cantidades de
-- diferencial delantero, transfer y ATF son de terceros, no de un manual de Nissan.

begin;

do $$
declare
  v_filas int;
begin
  if (select count(*) from public.vehicles) <> 1 then
    raise exception 'Se esperaba 1 vehículo. No se cambió nada.';
  end if;

  -- Solo toca filas que siguen como las dejó el 04.
  update public.parts_catalog c
     set codigo_oem   = d.codigo,
         cantidad     = d.cantidad,
         unidad       = 'L',
         notas_compra = d.notas,
         fuente       = d.fuente
    from (values
      ( 9, 'Líquido de frenos', null::numeric, 'KE903-99932', 2.0::numeric,
        'DOT 3. Código europeo, envase de 1 L: pedir el equivalente con el VIN. La cantidad es de una pauta de Chile para otro motor.',
        'Especificación: manual Nissan D23 en español, 2016. Código: Nissan Europa 2017. Cantidad: pauta de Chile'),
      (10, 'Aceite de diferencial delantero', null, null, 0.85,
        '80W-90 GL-5. No es el mismo aceite del trasero. Código pendiente.',
        'Especificación: manual Nissan D23 Tailandia, 2014. Cantidad: terceros'),
      (10, 'Aceite de diferencial trasero', 2.85, 'KE907-99933', 2.85,
        '75W-90 sintético GL-5 Super-S. No es el mismo aceite del delantero. Código europeo, envase de 1 L: pedir el equivalente con el VIN.',
        'Especificación y cantidad: manual Nissan D23 en español, 2016. Código: Nissan Europa 2017'),
      (11, 'Aceite de caja de transferencia', null, null, 1.5,
        'Nissan ATF D3M. Código pendiente.',
        'Especificación: manual Nissan D23 Tailandia, 2014. Cantidad: terceros'),
      (12, 'ATF original Nissan', null, 'KLE24-00002', 6,
        'Solo ATF original Nissan: Matic S. Un drenado lleva de 4 a 6 L y la caja completa, 10 L. Código europeo, envase de 20 L: pedir el equivalente con el VIN.',
        'Especificación: manual Nissan D23 en español, 2016. Código: Nissan Europa 2017. Cantidad: terceros'),
      (14, 'Long Life Coolant premezclado 50/50', 10.6, 'KE902-00045', 10.6,
        'Código europeo de la premezcla L255N, envase de 5 L. Existe otra, L248: confirmar cuál trae el vehículo antes de rellenar. Cantidad con depósito.',
        'Cantidad: manual Nissan D23 en español, 2016. Código: Nissan Europa 2017')
    ) as d (orden, nombre, cantidad_actual, codigo, cantidad, notas, fuente)
    join public.maintenance_plans p on p.orden = d.orden
   where c.plan_id = p.id
     and c.nombre_repuesto = d.nombre
     and c.codigo_oem is null
     and c.cantidad is not distinct from d.cantidad_actual
     and not c.verificado;

  get diagnostics v_filas = row_count;
  if v_filas <> 6 then
    raise exception 'Se esperaban 6 fluidos como los dejó el 04 y hay %. No se cambió nada.', v_filas;
  end if;
end;
$$;

commit;

-- Control: 13 filas, todas con verificado = false.
select p.orden, c.nombre_repuesto, c.codigo_oem, c.cantidad, c.unidad, c.verificado, c.fuente
  from public.parts_catalog c
  join public.maintenance_plans p on p.id = c.plan_id
 order by p.orden, c.nombre_repuesto;
