import { leerEntero } from './formato.ts'
import type { NuevoRegistro } from './tipos.ts'
import type { Fecha } from './vencimientos.ts'

/** Tope para atrapar errores de dedo, no un límite del vehículo. */
export const ODOMETRO_MAXIMO = 2_000_000
export const TAMANO_MAXIMO_FACTURA = 10 * 1024 * 1024
export const TIPOS_FACTURA = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']

export function validarOdometro(texto: string): { valor: number } | { error: string } {
  const valor = leerEntero(texto)
  if (valor === null) return { error: 'Escribí el kilometraje en números enteros, por ejemplo 12450.' }
  if (valor > ODOMETRO_MAXIMO) return { error: 'Ese kilometraje es demasiado alto. Revisá los dígitos.' }
  return { valor }
}

export function validarFactura(archivo: Pick<File, 'type' | 'size'>): string | null {
  if (!TIPOS_FACTURA.includes(archivo.type)) return 'La factura tiene que ser una foto (JPG, PNG, WebP, HEIC) o un PDF.'
  if (archivo.size === 0) return 'El archivo está vacío.'
  if (archivo.size > TAMANO_MAXIMO_FACTURA) return 'La factura supera los 10 MB.'
  return null
}

/** Texto que se guarda en la columna taller cuando el propietario hizo el servicio. */
export const HECHO_POR_MI = 'Hecho por mí'

/** '' = no se indicó quién lo hizo. */
export type Autor = '' | 'yo' | 'taller'

export const autorDe = (taller: string | null): Autor =>
  taller === null ? '' : taller === HECHO_POR_MI ? 'yo' : 'taller'

export interface CamposRegistro {
  planes: string[]
  /** Marca de repuesto o fluido por plan. */
  marcas: Record<string, string>
  fecha: string
  odometro: string
  autor: Autor
  /** Nombre del taller. Solo cuenta si autor es 'taller'. */
  taller: string
  costo: string
  numeroFactura: string
  observaciones: string
}

export type ErroresRegistro = Partial<Record<'planes' | 'fecha' | 'odometro' | 'taller' | 'costo', string>>
export type RegistroValidado = Omit<NuevoRegistro, 'id' | 'factura' | 'factura_url'>

const textoONull = (texto: string) => texto.trim() || null

export function validarRegistro(
  campos: CamposRegistro,
  hoy: Fecha,
): { registro: RegistroValidado } | { errores: ErroresRegistro } {
  const errores: ErroresRegistro = {}

  if (campos.planes.length === 0) errores.planes = 'Elegí al menos un servicio.'

  if (!/^\d{4}-\d{2}-\d{2}$/.test(campos.fecha)) errores.fecha = 'Indicá la fecha del servicio.'
  else if (campos.fecha > hoy) errores.fecha = 'La fecha no puede ser futura.'

  const odometro = validarOdometro(campos.odometro)
  if ('error' in odometro) errores.odometro = odometro.error

  const costo = campos.costo.trim() === '' ? null : leerEntero(campos.costo)
  if (costo === null && campos.costo.trim() !== '') errores.costo = 'Escribí el costo en colones, sin decimales.'

  const taller = textoONull(campos.taller)
  if (campos.autor === 'taller' && taller === null) errores.taller = 'Escribí el nombre del taller.'

  if (Object.keys(errores).length > 0 || 'error' in odometro) return { errores }

  return {
    registro: {
      fecha: campos.fecha,
      odometro_km: odometro.valor,
      taller: campos.autor === 'yo' ? HECHO_POR_MI : campos.autor === 'taller' ? taller : null,
      numero_factura: textoONull(campos.numeroFactura),
      costo_total_crc: costo,
      observaciones: textoONull(campos.observaciones),
      items: campos.planes.map((id) => ({
        plan_id: id,
        marca_repuesto: textoONull(campos.marcas[id] ?? ''),
      })),
    },
  }
}
