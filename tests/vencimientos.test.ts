import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularVencimiento as calcular,
  calcularVencimientos,
  diasEntre,
  entregaDe,
  hoyEnCostaRica,
  siguienteServicio,
  sumarMeses,
  ultimoServicio,
  type Contexto,
  type ContextoLista,
  type Plan,
  type Servicio,
} from '../src/lib/vencimientos.ts';

const plan = (id: string, km: number, meses: number, kmSub: number | null = null, mesesSub: number | null = null): Plan => ({
  id,
  intervalo_km: km,
  intervalo_meses: meses,
  intervalo_km_subsecuente: kmSub,
  intervalo_meses_subsecuente: mesesSub,
  opcional: false,
});

// Los 14 planes de la sección 5 del documento.
const PLANES: Plan[] = [
  plan('aceite_motor', 5000, 6),
  plan('filtro_cabina', 10000, 12),
  plan('filtro_aire', 15000, 12),
  plan('filtro_combustible', 15000, 12),
  plan('drenaje_agua', 5000, 6),
  plan('aditivo_inyectores', 10000, 6),
  plan('bornes_bateria', 10000, 12),
  plan('limpieza_motor', 5000, 6),
  plan('liquido_frenos', 30000, 24),
  plan('diferenciales', 40000, 24),
  plan('transfer', 40000, 24),
  plan('atf', 50000, 48),
  plan('llantas_frenos', 10000, 12),
  plan('refrigerante', 150000, 96, 75000, 48),
];
const buscar = (id: string) => PLANES.find((p) => p.id === id)!;
const ACEITE = buscar('aceite_motor');
const REFRIGERANTE = buscar('refrigerante');

// Datos ficticios: no son la fecha de entrega ni el odómetro reales del vehículo.
const ENTREGA = { fecha: '2025-01-15', odometro_km: 0 };
const ctx = (odometro_actual: number, hoy: string): Contexto => ({
  odometro_actual,
  hoy,
  entrega: ENTREGA,
});
const ctxLista = (odometro_actual: number, hoy: string): ContextoLista => ({
  ...ctx(odometro_actual, hoy),
  plan_servicio_id: 'aceite_motor',
});
// Un plan suelto, sin siguiente servicio: usa los umbrales del documento.
const calcularVencimiento = (p: Plan, hist: readonly Servicio[], c: Contexto) => calcular(p, hist, c, null);
const servicio = (plan_id: string, fecha: string, odometro_km: number): Servicio => ({ plan_id, fecha, odometro_km });

describe('fórmulas de RF-02', () => {
  it('suma los intervalos al último servicio', () => {
    const v = calcularVencimiento(ACEITE, [servicio('aceite_motor', '2025-06-10', 5200)], ctx(7200, '2025-08-10'));
    assert.equal(v.estado, 'al_dia');
    assert.equal(v.calculo?.proximo_km, 10200);
    assert.equal(v.calculo?.proxima_fecha, '2025-12-10');
    assert.equal(v.calculo?.km_restantes, 3000);
    assert.equal(v.calculo?.dias_restantes, 122);
  });
});

describe('lo que ocurra primero', () => {
  const hist = [servicio('aceite_motor', '2025-01-10', 1000)]; // vence a 6.000 km o 2025-07-10
  for (const [caso, odo, hoy, esperado] of [
    ['km vencido, tiempo al día', 6500, '2025-02-01', 'vencido'],
    ['tiempo vencido, km al día', 1500, '2025-08-01', 'vencido'],
    ['km próximo, tiempo al día', 5500, '2025-02-01', 'proximo'],
    ['tiempo próximo, km al día', 1500, '2025-07-01', 'proximo'],
    ['km próximo, tiempo vencido', 5500, '2025-08-01', 'vencido'],
    ['ambos al día', 1500, '2025-02-01', 'al_dia'],
  ] as const) {
    it(caso, () => assert.equal(calcularVencimiento(ACEITE, hist, ctx(odo, hoy)).estado, esperado));
  }
});

describe('bordes sin siguiente servicio calculable (umbrales del documento)', () => {
  const hist = [servicio('aceite_motor', '2025-01-10', 1000)];
  const estado = (odo: number, hoy: string) =>
    calcularVencimiento(ACEITE, hist, ctx(odo, hoy)).estado;

  it('1.001 km al día; 1.000 km próximo', () => {
    assert.equal(estado(4999, '2025-02-01'), 'al_dia');
    assert.equal(estado(5000, '2025-02-01'), 'proximo');
  });
  it('31 días al día; 30 días próximo', () => {
    assert.equal(estado(1000, '2025-06-09'), 'al_dia');
    assert.equal(estado(1000, '2025-06-10'), 'proximo');
  });
  it('1 km o 1 día restante: próximo', () => {
    assert.equal(estado(5999, '2025-02-01'), 'proximo');
    assert.equal(estado(1000, '2025-07-09'), 'proximo');
  });
  it('0 km o 0 días: vencido', () => {
    assert.equal(estado(6000, '2025-02-01'), 'vencido');
    assert.equal(estado(1000, '2025-07-10'), 'vencido');
  });
  it('1 km o 1 día pasado: vencido', () => {
    assert.equal(estado(6001, '2025-02-01'), 'vencido');
    assert.equal(estado(1000, '2025-07-11'), 'vencido');
  });
});

describe('primer servicio sin historial', () => {
  it('cuenta desde la entrega', () => {
    const v = calcularVencimiento(ACEITE, [], ctx(3000, '2025-03-01'));
    assert.equal(v.calculo?.proximo_km, 5000);
    assert.equal(v.calculo?.proxima_fecha, '2025-07-15');
    assert.equal(v.estado, 'al_dia');
  });
  it('respeta un odómetro de entrega distinto de 0', () => {
    const v = calcularVencimiento(ACEITE, [], { ...ctx(3000, '2025-03-01'), entrega: { fecha: '2025-01-15', odometro_km: 120 } });
    assert.equal(v.calculo?.proximo_km, 5120);
  });
  it('sin entrega cargada no inventa una base', () => {
    const v = calcularVencimiento(ACEITE, [], { ...ctx(3000, '2025-03-01'), entrega: null });
    assert.equal(v.estado, 'sin_datos');
  });
  it('entregaDe: falta la fecha o el odómetro, no hay entrega; 0 km es válido', () => {
    assert.equal(entregaDe({ fecha_compra: null, odometro_inicial: 0 }), null);
    assert.equal(entregaDe({ fecha_compra: '2025-01-15', odometro_inicial: null }), null);
    assert.deepEqual(entregaDe({ fecha_compra: '2025-01-15', odometro_inicial: 0 }), ENTREGA);
  });
  it('sin odómetro actual queda sin datos, aun con historial', () => {
    const v = calcularVencimiento(ACEITE, [servicio('aceite_motor', '2025-05-01', 4000)], { ...ctx(0, '2025-05-02'), odometro_actual: null });
    assert.equal(v.estado, 'sin_datos');
  });
  it('con historial, el servicio reemplaza a la entrega', () => {
    const v = calcularVencimiento(ACEITE, [servicio('aceite_motor', '2025-05-01', 4000)], { ...ctx(4100, '2025-05-02'), entrega: null });
    assert.equal(v.calculo?.proximo_km, 9000);
  });
  it('el servicio de otro plan no cuenta como historial', () => {
    const v = calcularVencimiento(ACEITE, [servicio('filtro_aire', '2025-05-01', 4000)], ctx(4100, '2025-05-02'));
    assert.equal(v.calculo?.proximo_km, 5000);
  });
});

describe('refrigerante', () => {
  it('primer cambio: 150.000 km o 96 meses desde la entrega', () => {
    const v = calcularVencimiento(REFRIGERANTE, [], ctx(20000, '2026-01-15'));
    assert.equal(v.calculo?.proximo_km, 150000);
    assert.equal(v.calculo?.proxima_fecha, '2033-01-15');
  });
  it('con un cambio registrado: 75.000 km o 48 meses desde ese cambio', () => {
    const v = calcularVencimiento(REFRIGERANTE, [servicio('refrigerante', '2030-03-01', 90000)], ctx(90000, '2030-03-01'));
    assert.equal(v.calculo?.proximo_km, 165000);
    assert.equal(v.calculo?.proxima_fecha, '2034-03-01');
  });
  it('con dos cambios sigue en 75.000 km o 48 meses', () => {
    const hist = [servicio('refrigerante', '2033-01-01', 149000), servicio('refrigerante', '2036-12-01', 223000)];
    const v = calcularVencimiento(REFRIGERANTE, hist, ctx(223000, '2036-12-01'));
    assert.equal(v.calculo?.proximo_km, 298000);
    assert.equal(v.calculo?.proxima_fecha, '2040-12-01');
  });
});

describe('plan opcional', () => {
  const ADITIVO: Plan = { ...buscar('aditivo_inyectores'), opcional: true };
  const esperado = { plan_id: 'aditivo_inyectores', estado: 'opcional', calculo: null };
  it('no vence aunque supere sus intervalos, con o sin historial', () => {
    assert.deepEqual(calcularVencimiento(ADITIVO, [], ctx(90000, '2030-01-01')), esperado);
    const hist = [servicio('aditivo_inyectores', '2025-02-01', 1000)];
    assert.deepEqual(calcularVencimiento(ADITIVO, hist, ctx(90000, '2030-01-01')), esperado);
  });
  it('queda opcional también sin odómetro ni entrega', () => {
    assert.deepEqual(calcularVencimiento(ADITIVO, [], { odometro_actual: null, hoy: '2025-02-01', entrega: null }), esperado);
  });
  it('va al final de la lista', () => {
    const vs = calcularVencimientos([ADITIVO, ...PLANES.filter((p) => p.id !== ADITIVO.id)], [], ctxLista(0, ENTREGA.fecha));
    assert.deepEqual(vs.at(-1), esperado);
  });
});

describe('último servicio', () => {
  it('toma el más reciente aunque se registre fuera de orden', () => {
    const hist = [servicio('a', '2025-06-01', 9000), servicio('a', '2025-01-01', 4000)];
    assert.equal(ultimoServicio('a', hist)?.odometro_km, 9000);
  });
  it('con la misma fecha toma el mayor odómetro', () => {
    const hist = [servicio('a', '2025-06-01', 9050), servicio('a', '2025-06-01', 9000)];
    assert.equal(ultimoServicio('a', hist)?.odometro_km, 9050);
  });
});

describe('fechas', () => {
  it('ajusta al último día del mes', () => {
    assert.equal(sumarMeses('2025-08-31', 6), '2026-02-28');
    assert.equal(sumarMeses('2027-08-31', 6), '2028-02-29');
    assert.equal(sumarMeses('2024-02-29', 12), '2025-02-28');
  });
  it('cruza el año', () => assert.equal(sumarMeses('2025-12-15', 1), '2026-01-15'));
  it('cuenta días, incluso negativos', () => {
    assert.equal(diasEntre('2025-12-31', '2026-01-01'), 1);
    assert.equal(diasEntre('2026-01-01', '2025-12-31'), -1);
  });
  it('rechaza fechas inválidas', () => {
    assert.throws(() => sumarMeses('2025-02-30', 1), RangeError);
    assert.throws(() => sumarMeses('15/01/2025', 1), RangeError);
  });
  it('usa el día de Costa Rica y no el de UTC', () => {
    assert.equal(hoyEnCostaRica(new Date('2026-01-01T05:59:59Z')), '2025-12-31');
    assert.equal(hoyEnCostaRica(new Date('2026-01-01T06:00:00Z')), '2026-01-01');
  });
});

describe('los 14 planes', () => {
  it('cada plan vence según su intervalo de la sección 5', () => {
    const vs = calcularVencimientos(PLANES, [], ctxLista(0, ENTREGA.fecha));
    assert.equal(vs.length, 14);
    for (const v of vs) {
      const p = buscar(v.plan_id);
      assert.equal(v.calculo?.proximo_km, p.intervalo_km);
      assert.equal(v.calculo?.proxima_fecha, sumarMeses(ENTREGA.fecha, p.intervalo_meses));
    }
  });
  it('ordena por estado y luego por fracción de intervalo restante', () => {
    const planes = ['atf', 'filtro_aire', 'aceite_motor', 'filtro_cabina', 'liquido_frenos'].map(buscar);
    const hist = [servicio('aceite_motor', '2025-07-01', 5000), servicio('filtro_aire', '2025-10-01', 9000)];
    const vs = calcularVencimientos(planes, hist, ctxLista(9500, '2025-10-10'));
    assert.deepEqual(
      vs.map((v) => [v.plan_id, v.estado]),
      [
        ['filtro_cabina', 'proximo'],
        ['aceite_motor', 'proximo'],
        ['liquido_frenos', 'al_dia'],
        ['atf', 'al_dia'],
        ['filtro_aire', 'al_dia'],
      ],
    );
  });
});

describe('próximo = lo que toca en el siguiente servicio', () => {
  // Aceite hecho a los 25.000 km el 2026-07-08: siguiente servicio a los 30.000 km o el 2027-01-08.
  const ACEITE_25 = servicio('aceite_motor', '2026-07-08', 25000);
  /** Estado de un plan que vence en el km y la fecha dados. */
  const estado = (km: number, fecha: string, c = ctxLista(29000, '2026-12-01'), aceite = ACEITE_25) => {
    const otro = plan('otro', 10000, 12);
    const hist = [aceite, servicio('otro', sumarMeses(fecha, -12), km - 10000)];
    return calcularVencimientos([ACEITE, otro], hist, c).find((v) => v.plan_id === 'otro')!.estado;
  };
  const LEJOS = '2029-01-01';

  it('expone el kilometraje y la fecha del siguiente servicio', () => {
    assert.deepEqual(siguienteServicio(PLANES, [ACEITE_25], ctxLista(29000, '2026-12-01')), { km: 30000, fecha: '2027-01-08', vencido: false });
  });
  it('por km: el mismo servicio es próximo; los posteriores, al día', () => {
    assert.equal(estado(30000, LEJOS), 'proximo');
    assert.equal(estado(35000, LEJOS), 'al_dia');
    assert.equal(estado(40000, LEJOS), 'al_dia');
  });
  it('por fecha: el mismo día o antes es próximo; un día después, al día', () => {
    assert.equal(estado(90000, '2027-01-07'), 'proximo');
    assert.equal(estado(90000, '2027-01-08'), 'proximo');
    assert.equal(estado(90000, '2027-01-09'), 'al_dia');
  });
  it('no separa planes de la misma visita por un desfase de hasta 500 km', () => {
    const aceite = servicio('aceite_motor', '2026-07-08', 24990); // vence a los 29.990
    assert.equal(estado(30000, LEJOS, undefined, aceite), 'proximo');
    assert.equal(estado(30490, LEJOS, undefined, aceite), 'proximo');
    assert.equal(estado(30491, LEJOS, undefined, aceite), 'al_dia');
  });
  it('un plan ya vencido sigue vencido', () => {
    assert.equal(estado(29000, LEJOS), 'vencido');
    assert.equal(estado(90000, '2026-12-01'), 'vencido');
  });
  it('estar a menos de 1.000 km o 30 días ya no alcanza', () => {
    const recien = servicio('aceite_motor', '2026-12-01', 25000); // siguiente: 30.000 km o 2027-06-01
    assert.equal(estado(30600, '2027-06-20', ctxLista(29900, '2027-05-25'), recien), 'al_dia');
  });
  it('aceite recién hecho: el siguiente servicio pasa al que sigue', () => {
    const c = ctxLista(30000, '2026-12-28');
    const hecho = servicio('aceite_motor', '2026-12-28', 30000);
    assert.deepEqual(siguienteServicio(PLANES, [hecho], c), { km: 35000, fecha: '2027-06-28', vencido: false });
    assert.equal(estado(35000, LEJOS, c, hecho), 'proximo');
    assert.equal(estado(40000, LEJOS, c, hecho), 'al_dia');
    assert.equal(calcularVencimientos([ACEITE], [hecho], c)[0]!.estado, 'proximo');
  });
  it('aceite vencido por km: la visita es al kilometraje actual', () => {
    const c = ctxLista(31500, '2026-12-01');
    assert.deepEqual(siguienteServicio(PLANES, [ACEITE_25], c), { km: 30000, fecha: '2027-01-08', vencido: true });
    assert.equal(estado(31700, LEJOS, c), 'proximo');
    assert.equal(estado(35000, LEJOS, c), 'al_dia');
  });
  it('aceite vencido por fecha: conserva lo que toca a su kilometraje', () => {
    const c = ctxLista(27000, '2027-02-01');
    assert.equal(siguienteServicio(PLANES, [ACEITE_25], c)?.vencido, true);
    assert.equal(estado(30000, LEJOS, c), 'proximo');
    assert.equal(estado(90000, '2027-02-02', c), 'al_dia');
  });
  it('sin datos del aceite usa los umbrales del documento', () => {
    const c: ContextoLista = { ...ctxLista(29000, '2026-12-01'), entrega: null };
    const hist = [servicio('filtro_cabina', '2026-06-01', 20000), servicio('filtro_aire', '2026-06-01', 20000)];
    assert.equal(siguienteServicio(PLANES, hist, c), null);
    const vs = calcularVencimientos(PLANES, hist, c);
    assert.equal(vs.find((v) => v.plan_id === 'filtro_cabina')?.estado, 'proximo');
    assert.equal(vs.find((v) => v.plan_id === 'filtro_aire')?.estado, 'al_dia');
    assert.equal(vs.find((v) => v.plan_id === 'aceite_motor')?.estado, 'sin_datos');
  });
  it('sin plan de aceite o sin kilometraje actual no hay siguiente servicio', () => {
    assert.equal(siguienteServicio(PLANES, [ACEITE_25], { ...ctxLista(29000, '2026-12-01'), plan_servicio_id: null }), null);
    assert.equal(siguienteServicio(PLANES, [ACEITE_25], { ...ctxLista(0, '2026-12-01'), odometro_actual: null }), null);
  });
});

describe('límite que manda', () => {
  const hist = [servicio('aceite_motor', '2025-01-10', 1000)]; // vence a 6.000 km o 2025-07-10
  const limite = (odo: number, hoy: string) => calcularVencimiento(ACEITE, hist, ctx(odo, hoy)).calculo?.limite;
  it('vencido por uno solo: ese', () => {
    assert.equal(limite(6000, '2025-02-01'), 'km');
    assert.equal(limite(1500, '2025-07-10'), 'tiempo');
  });
  it('vencido por los dos: el más pasado en proporción a su intervalo', () => {
    assert.equal(limite(10000, '2025-07-11'), 'km');
    assert.equal(limite(6001, '2025-12-10'), 'tiempo');
  });
  it('próximo por uno solo: ese, aunque al otro le quede menor proporción', () => {
    const atf = buscar('atf'); // desde la entrega: 50.000 km o 2029-01-15
    const v = calcular(atf, [], ctx(48000, '2028-11-15'), { km: 48500, fecha: '2029-02-01', vencido: false });
    assert.equal(v.estado, 'proximo');
    assert.equal(v.calculo?.limite, 'tiempo');
    const w = calcular(atf, [], ctx(48000, '2028-11-15'), { km: 49500, fecha: '2028-12-01', vencido: false });
    assert.equal(w.estado, 'proximo');
    assert.equal(w.calculo?.limite, 'km');
  });
  it('al día: el de menor proporción restante', () => {
    assert.equal(limite(4000, '2025-02-01'), 'km');
    assert.equal(limite(1100, '2025-05-10'), 'tiempo');
  });
});

describe('panel del vehículo al 2026-12-23', () => {
  // Visitas estimadas de sql/09 y sql/12 v2, con diferenciales y transfer a 48 meses.
  const planes = PLANES.map((p) => (['diferenciales', 'transfer'].includes(p.id) ? { ...p, intervalo_meses: 48 } : p));
  const visitas: [string, number, string[]][] = [
    ['2025-03-25', 5000, ['aceite_motor', 'filtro_cabina', 'limpieza_motor']],
    ['2025-07-21', 10000, ['aceite_motor', 'limpieza_motor']],
    ['2025-11-15', 15000, ['aceite_motor', 'filtro_cabina', 'limpieza_motor']],
    ['2026-03-13', 20000, ['aceite_motor', 'filtro_aire', 'filtro_combustible', 'limpieza_motor']],
    ['2026-07-08', 25000, ['aceite_motor', 'filtro_cabina', 'limpieza_motor']],
  ];
  const hist = visitas.flatMap(([fecha, km, ids]) => ids.map((id) => servicio(id, fecha, km)));
  const c: ContextoLista = {
    odometro_actual: 29943,
    hoy: '2026-12-23',
    entrega: { fecha: '2024-12-25', odometro_km: 0 },
    plan_servicio_id: 'aceite_motor',
  };
  it('separa lo del servicio de los 30.000 km de lo que toca después', () => {
    assert.deepEqual(siguienteServicio(planes, hist, c), { km: 30000, fecha: '2027-01-08', vencido: false });
    const vs = calcularVencimientos(planes, hist, c);
    const ids = (e: string) => vs.filter((v) => v.estado === e).map((v) => v.plan_id).sort();
    assert.deepEqual(ids('vencido'), ['aditivo_inyectores', 'bornes_bateria', 'drenaje_agua', 'llantas_frenos']);
    assert.deepEqual(ids('proximo'), ['aceite_motor', 'limpieza_motor', 'liquido_frenos']);
    assert.deepEqual(ids('al_dia'), ['atf', 'diferenciales', 'filtro_aire', 'filtro_cabina', 'filtro_combustible', 'refrigerante', 'transfer']);
  });
});
