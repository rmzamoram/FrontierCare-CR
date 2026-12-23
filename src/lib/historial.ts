import type { Datos, Visita } from './tipos.ts'
import { autorDe } from './validacion.ts'

export interface FiltrosHistorial {
  /** '' = todos. */
  planId: string
  /** '' = todos. Cuatro dígitos. */
  anio: string
  texto: string
}

export const SIN_FILTROS: FiltrosHistorial = { planId: '', anio: '', texto: '' }

/** Minúsculas y sin tildes, para que "refrigeracion" encuentre "Refrigeración". */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function filtrarVisitas({ visitas, planes }: Datos, { planId, anio, texto }: FiltrosHistorial): Visita[] {
  const nombres = new Map(planes.map((p) => [p.id, p.nombre]))
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
  return visitas.filter((v) => {
    if (planId && !v.items.some((i) => i.plan_id === planId)) return false
    if (anio && !v.fecha.startsWith(`${anio}-`)) return false
    if (palabras.length === 0) return true
    const contenido = normalizar(
      [
        v.taller,
        v.numero_factura,
        v.observaciones,
        ...v.items.flatMap((i) => [nombres.get(i.plan_id), i.marca_repuesto]),
      ]
        .filter(Boolean)
        .join(' '),
    )
    return palabras.every((p) => contenido.includes(p))
  })
}

export const aniosDe = (visitas: readonly Visita[]): string[] =>
  [...new Set(visitas.map((v) => v.fecha.slice(0, 4)))].sort().reverse()

/** Suma los costos conocidos y cuenta las visitas que no lo tienen, para no ocultarlas. */
export function sumarCostos(visitas: readonly Visita[]): { total: number; sinCosto: number } {
  let total = 0
  let sinCosto = 0
  for (const { costo_total_crc } of visitas) {
    if (costo_total_crc === null) sinCosto++
    else total += costo_total_crc
  }
  return { total, sinCosto }
}

export function textoAutor(taller: string | null): string {
  switch (autorDe(taller)) {
    case 'yo':
      return 'Hecho por mí'
    case 'taller':
      return `Taller: ${taller}`
    case '':
      return 'Sin indicar quién lo hizo'
  }
}
