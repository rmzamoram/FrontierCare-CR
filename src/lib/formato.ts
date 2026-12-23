import type { Fecha } from './vencimientos.ts'

const numero = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0, useGrouping: true })
const fechaCorta = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export const formatoKm = (km: number) => `${numero.format(km)} km`
export const formatoColones = (monto: number) => `₡${numero.format(monto)}`
export const formatoFecha = (fecha: Fecha) => fechaCorta.format(new Date(`${fecha}T00:00:00Z`))

/**
 * Lee un entero escrito por una persona. Acepta separadores de miles bien puestos
 * ("12.450", "12,450", "12 450") y rechaza decimales, negativos y texto.
 */
export function leerEntero(texto: string): number | null {
  const limpio = texto.trim()
  if (!/^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(limpio)) return null
  const valor = Number(limpio.replace(/\D/g, ''))
  return Number.isSafeInteger(valor) ? valor : null
}

/** Meses en años cuando son años enteros: 24 da "2 años", 6 da "6 meses". */
export function textoPlazo(meses: number): string {
  const enAnios = meses % 12 === 0
  const n = enAnios ? meses / 12 : meses
  if (enAnios) return n === 1 ? '1 año' : `${n} años`
  return n === 1 ? '1 mes' : `${n} meses`
}

/** "5.000 km o 6 meses". Antes de 8 y 11 la conjunción es "u". */
export function textoIntervalo(km: number, meses: number): string {
  const plazo = textoPlazo(meses)
  return `${formatoKm(km)} ${/^(8|11 )/.test(plazo) ? 'u' : 'o'} ${plazo}`
}

export function textoKmRestantes(km: number): string {
  if (km < 0) return `Pasado por ${formatoKm(-km)}`
  return km === 0 ? 'Toca en este kilometraje' : `Faltan ${formatoKm(km)}`
}

export function textoDiasRestantes(dias: number): string {
  const n = Math.abs(dias)
  const unidad = n === 1 ? 'día' : 'días'
  if (dias < 0) return `Pasado por ${numero.format(n)} ${unidad}`
  return dias === 0 ? 'Toca hoy' : `${n === 1 ? 'Falta' : 'Faltan'} ${numero.format(n)} ${unidad}`
}

const decimal = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 })
export const formatoCantidad = (cantidad: number, unidad: string | null) =>
  `${decimal.format(cantidad)}${unidad ? ` ${unidad}` : ''}`
