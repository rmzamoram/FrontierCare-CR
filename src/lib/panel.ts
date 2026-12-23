import type { Datos, PlanMantenimiento } from './tipos.ts'
import {
  calcularVencimientos,
  entregaDe,
  siguienteServicio,
  ultimoServicio,
  type ContextoLista,
  type Estado,
  type Fecha,
  type Servicio,
  type SiguienteServicio,
  type Vencimiento,
} from './vencimientos.ts'

export interface FilaPanel extends Vencimiento {
  plan: PlanMantenimiento
  /** El intervalo que rige ahora: en el refrigerante cambia después del primer cambio. */
  intervalo: { km: number; meses: number; esPrimerCambio: boolean }
}

export interface Panel {
  filas: FilaPanel[]
  conteo: Record<Estado, number>
  /** null si faltan datos para calcularlo. */
  siguiente: SiguienteServicio | null
}

export const serviciosDe = (datos: Datos): Servicio[] =>
  datos.visitas.flatMap(({ fecha, odometro_km, items }) =>
    items.map(({ plan_id }) => ({ plan_id, fecha, odometro_km })),
  )

function intervaloDe(plan: PlanMantenimiento, servicios: readonly Servicio[]): FilaPanel['intervalo'] {
  const { intervalo_km_subsecuente: kmSub, intervalo_meses_subsecuente: mesesSub } = plan
  const hecho = ultimoServicio(plan.id, servicios) !== null
  return {
    km: (hecho ? kmSub : null) ?? plan.intervalo_km,
    meses: (hecho ? mesesSub : null) ?? plan.intervalo_meses,
    esPrimerCambio: !hecho && (kmSub !== null || mesesSub !== null),
  }
}

/** Une cada vencimiento con su plan, conserva el orden por urgencia y cuenta por estado. */
export function armarPanel(datos: Datos, hoy: Fecha): Panel {
  const planes = new Map(datos.planes.map((p) => [p.id, p]))
  const servicios = serviciosDe(datos)
  const contexto: ContextoLista = {
    odometro_actual: datos.vehiculo.odometro_actual,
    hoy,
    entrega: entregaDe(datos.vehiculo),
    plan_servicio_id: datos.planes.find((p) => p.orden === 1)?.id ?? null,
  }
  const filas = calcularVencimientos(datos.planes, servicios, contexto).map((v) => {
    const plan = planes.get(v.plan_id)!
    return { ...v, plan, intervalo: intervaloDe(plan, servicios) }
  })

  const conteo: Record<Estado, number> = { vencido: 0, proximo: 0, al_dia: 0, sin_datos: 0, opcional: 0 }
  for (const fila of filas) conteo[fila.estado]++
  return { filas, conteo, siguiente: siguienteServicio(datos.planes, servicios, contexto) }
}
