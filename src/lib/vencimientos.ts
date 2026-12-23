/**
 * Cálculo de vencimientos (RF-02): por kilometraje o tiempo, lo que ocurra primero.
 * Funciones puras: no leen el reloj ni la base. Las fechas son texto 'YYYY-MM-DD',
 * igual que las columnas `date` de PostgreSQL.
 */

export type Fecha = string;

export interface Plan {
  id: string;
  intervalo_km: number;
  intervalo_meses: number;
  /** Rigen desde el segundo cambio (refrigerante). null: el intervalo no cambia. */
  intervalo_km_subsecuente: number | null;
  intervalo_meses_subsecuente: number | null;
  /** true: se puede registrar, pero no genera vencimiento. Sus intervalos no se usan. */
  opcional: boolean;
}

/** Un servicio realizado: un renglón de maintenance_log_items con los datos de su visita. */
export interface Servicio {
  plan_id: string;
  fecha: Fecha;
  odometro_km: number;
}

/** Punto desde el que se cuenta un plan. */
export interface Base {
  fecha: Fecha;
  odometro_km: number;
}

export type Estado = 'vencido' | 'proximo' | 'al_dia' | 'sin_datos' | 'opcional';

export interface Vencimiento {
  plan_id: string;
  estado: Estado;
  /** null solo cuando estado es 'sin_datos' u 'opcional'. */
  calculo: {
    proximo_km: number;
    proxima_fecha: Fecha;
    km_restantes: number;
    dias_restantes: number;
    /**
     * Cuál manda. Si solo uno causa el estado Vencido o Próximo, es ese. Si no, el que
     * tiene menor fracción de intervalo restante: es una aproximación, porque no se
     * conoce el ritmo de uso del vehículo.
     */
    limite: 'km' | 'tiempo';
    /** Menor fracción de intervalo restante entre km y tiempo. Sirve para ordenar. */
    fraccion_restante: number;
  } | null;
}

/** Próxima visita al taller: la marca el vencimiento del aceite. */
export interface SiguienteServicio {
  km: number;
  fecha: Fecha;
  /** true si ya se pasó el kilometraje o la fecha: la visita toca ahora. */
  vencido: boolean;
}

/**
 * Diferencia de kilometraje que todavía cuenta como la misma visita. Con el aceite a los
 * 29.990 km y otro plan a los 30.000, los dos se hacen juntos.
 */
export const TOLERANCIA_KM = 500;

/** Umbrales del documento. Solo se usan si no se puede calcular el siguiente servicio. */
export const UMBRAL_KM = 1000;
export const UMBRAL_DIAS = 30;

const MS_POR_DIA = 86_400_000;

function aUtc(fecha: Fecha): Date {
  const d = new Date(`${fecha}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(d.getTime()) || aTexto(d) !== fecha) {
    throw new RangeError(`Fecha inválida: ${fecha}`);
  }
  return d;
}

function aTexto(d: Date): Fecha {
  return d.toISOString().slice(0, 10);
}

/** Suma meses como PostgreSQL: si el día no existe en el mes destino, usa el último. */
export function sumarMeses(fecha: Fecha, meses: number): Fecha {
  const d = aUtc(fecha);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + meses);
  const ultimoDia = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimoDia));
  return aTexto(d);
}

export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return (aUtc(hasta).getTime() - aUtc(desde).getTime()) / MS_POR_DIA;
}

/** Fecha de hoy en Costa Rica. Vercel corre en UTC: desde las 18:00 ya es mañana allá. */
export function hoyEnCostaRica(ahora: Date = new Date()): Fecha {
  // Costa Rica usa UTC-6 todo el año, sin horario de verano.
  return aTexto(new Date(ahora.getTime() - 6 * 3_600_000));
}

/** El servicio más reciente por fecha; si empatan, el de mayor odómetro. */
export function ultimoServicio(planId: string, servicios: readonly Servicio[]): Servicio | null {
  let ultimo: Servicio | null = null;
  for (const s of servicios) {
    if (s.plan_id !== planId) continue;
    if (
      ultimo === null ||
      s.fecha > ultimo.fecha ||
      (s.fecha === ultimo.fecha && s.odometro_km > ultimo.odometro_km)
    ) {
      ultimo = s;
    }
  }
  return ultimo;
}

export interface Contexto {
  /** null si todavía no se cargó: sin él no hay cálculo por km y el plan queda 'sin_datos'. */
  odometro_actual: number | null;
  hoy: Fecha;
  /** Entrega del vehículo. null si todavía no se cargó. */
  entrega: Base | null;
}

/** Contexto de la lista completa. */
export interface ContextoLista extends Contexto {
  /** id del plan de aceite (orden 1), que marca cada visita. null si no existe. */
  plan_servicio_id: string | null;
}

/** Arma la entrega con las columnas de vehicles. Si falta alguna, devuelve null. */
export function entregaDe(v: { fecha_compra: Fecha | null; odometro_inicial: number | null }): Base | null {
  if (v.fecha_compra === null || v.odometro_inicial === null) return null;
  return { fecha: v.fecha_compra, odometro_km: v.odometro_inicial };
}

/** null si falta el plan de aceite o los datos para calcularlo. */
export function siguienteServicio(
  planes: readonly Plan[],
  servicios: readonly Servicio[],
  contexto: ContextoLista,
): SiguienteServicio | null {
  const aceite = planes.find((p) => p.id === contexto.plan_servicio_id);
  if (!aceite) return null;
  const { estado, calculo } = calcularVencimiento(aceite, servicios, contexto, null);
  return calculo && { km: calculo.proximo_km, fecha: calculo.proxima_fecha, vencido: estado === 'vencido' };
}

/**
 * - Vencido: ya llegó a su kilometraje o a su fecha.
 * - Próximo: vence en el siguiente servicio o antes, por kilometraje o por fecha.
 * - Al día: le toca en un servicio posterior.
 */
export function calcularVencimiento(
  plan: Plan,
  servicios: readonly Servicio[],
  { odometro_actual, hoy, entrega }: Contexto,
  siguiente: SiguienteServicio | null,
): Vencimiento {
  if (plan.opcional) return { plan_id: plan.id, estado: 'opcional', calculo: null };

  const ultimo = ultimoServicio(plan.id, servicios);
  // Sin servicios registrados, el plan cuenta desde la entrega del vehículo.
  const base: Base | null = ultimo ?? entrega;

  if (base === null || odometro_actual === null) return { plan_id: plan.id, estado: 'sin_datos', calculo: null };

  const intervaloKm = (ultimo && plan.intervalo_km_subsecuente) ?? plan.intervalo_km;
  const intervaloMeses = (ultimo && plan.intervalo_meses_subsecuente) ?? plan.intervalo_meses;

  const proximo_km = base.odometro_km + intervaloKm;
  const proxima_fecha = sumarMeses(base.fecha, intervaloMeses);
  const km_restantes = proximo_km - odometro_actual;
  const dias_restantes = diasEntre(hoy, proxima_fecha);

  // Con el siguiente servicio atrasado, la visita es hoy y al kilometraje actual.
  const km_hasta_servicio = siguiente
    ? Math.max(siguiente.km - odometro_actual, 0) + TOLERANCIA_KM
    : UMBRAL_KM;
  const dias_hasta_servicio = siguiente ? Math.max(diasEntre(hoy, siguiente.fecha), 0) : UMBRAL_DIAS;

  // Lo que ocurra primero: alcanza con que se cumpla por kilometraje o por fecha.
  let estado: Estado = 'al_dia';
  let porKm = km_restantes <= 0;
  let porTiempo = dias_restantes <= 0;
  if (porKm || porTiempo) {
    estado = 'vencido';
  } else {
    porKm = km_restantes <= km_hasta_servicio;
    porTiempo = dias_restantes <= dias_hasta_servicio;
    if (porKm || porTiempo) estado = 'proximo';
  }

  const fraccionKm = km_restantes / intervaloKm;
  const fraccionTiempo = dias_restantes / diasEntre(base.fecha, proxima_fecha);
  const mandaKm = porKm === porTiempo ? fraccionKm <= fraccionTiempo : porKm;

  return {
    plan_id: plan.id,
    estado,
    calculo: {
      proximo_km,
      proxima_fecha,
      km_restantes,
      dias_restantes,
      limite: mandaKm ? 'km' : 'tiempo',
      fraccion_restante: Math.min(fraccionKm, fraccionTiempo),
    },
  };
}

const ORDEN: Record<Estado, number> = { vencido: 0, proximo: 1, sin_datos: 2, al_dia: 3, opcional: 4 };

/** Calcula todos los planes y los ordena por urgencia: estado y luego fracción restante. */
export function calcularVencimientos(
  planes: readonly Plan[],
  servicios: readonly Servicio[],
  contexto: ContextoLista,
): Vencimiento[] {
  const siguiente = siguienteServicio(planes, servicios, contexto);
  return planes
    .map((p) => calcularVencimiento(p, servicios, contexto, siguiente))
    .sort(
      (a, b) =>
        ORDEN[a.estado] - ORDEN[b.estado] ||
        (a.calculo?.fraccion_restante ?? 0) - (b.calculo?.fraccion_restante ?? 0),
    );
}
