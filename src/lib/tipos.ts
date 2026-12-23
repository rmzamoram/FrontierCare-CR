import type { Fecha, Plan } from './vencimientos.ts'

export interface Vehiculo {
  id: string
  marca: string
  modelo: string
  anio: number
  motor: string | null
  /** null = dato pendiente. No se reemplaza por 0: daría vencimientos falsos. */
  fecha_compra: Fecha | null
  odometro_inicial: number | null
  odometro_actual: number | null
}

export interface PlanMantenimiento extends Plan {
  /** Número del plan, de 1 a 14. El 1 es el aceite, que marca cada servicio. */
  orden: number
  nombre: string
  categoria: string
  especificacion_oem: string | null
  notas: string | null
}

/** Una visita al taller, con los planes que se atendieron. */
export interface Visita {
  id: string
  fecha: Fecha
  odometro_km: number
  taller: string | null
  numero_factura: string | null
  /** null = no se sabe. 0 = no tuvo costo. */
  costo_total_crc: number | null
  /** Ruta dentro del bucket privado, no una URL. */
  factura_url: string | null
  observaciones: string | null
  items: { plan_id: string; marca_repuesto: string | null }[]
}

export interface Repuesto {
  id: string
  plan_id: string
  nombre_repuesto: string
  tipo: string
  codigo_oem: string | null
  marca_recomendada: string | null
  /** null = cantidad pendiente de confirmar. */
  cantidad: number | null
  unidad: string | null
  solo_original: boolean
  notas_compra: string | null
  verificado: boolean
}

/** Todo lo que necesitan las pantallas, leído de una sola vez. */
export interface Datos {
  vehiculo: Vehiculo
  planes: PlanMantenimiento[]
  /** De la más nueva a la más vieja. */
  visitas: Visita[]
  repuestos: Repuesto[]
}

/** Una visita lista para guardar, nueva o editada. */
export interface NuevoRegistro extends Visita {
  /** Archivo por subir. Reemplaza a factura_url. */
  factura: File | null
}
