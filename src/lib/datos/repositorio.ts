import type { Datos, NuevoRegistro, Visita } from '../tipos.ts'

/** Lo único que las pantallas conocen de la base. Hay dos versiones: Supabase y ejemplo. */
export interface Repositorio {
  readonly esEjemplo: boolean
  haySesion(): Promise<boolean>
  iniciarSesion(correo: string, clave: string): Promise<void>
  cerrarSesion(): Promise<void>
  leerDatos(): Promise<Datos>
  actualizarOdometro(vehiculoId: string, km: number): Promise<void>
  /** Guarda la visita con sus servicios y sube el odómetro si el nuevo es mayor. */
  registrarServicio(vehiculoId: string, registro: NuevoRegistro): Promise<void>
  /** Reemplaza los datos y el detalle de una visita. No baja el odómetro. */
  editarServicio(vehiculoId: string, registro: NuevoRegistro, facturaAnterior: string | null): Promise<void>
  eliminarServicio(visita: Visita): Promise<void>
  /** Devuelve una dirección temporal para ver la factura. */
  direccionFactura(ruta: string): Promise<string>
}

/** Error cuyo mensaje se le puede mostrar a la persona tal cual. */
export class ErrorDatos extends Error {}

/** Un intento anterior sí llegó a la base, aunque la respuesta se perdió. */
export class ErrorYaGuardado extends ErrorDatos {
  constructor() {
    super('Este servicio ya quedó guardado en un intento anterior. Si cambiaste algo después, ese cambio no se guardó.')
  }
}

export const mensajeDe = (error: unknown): string =>
  error instanceof ErrorDatos ? error.message : 'Algo falló. Revisá tu conexión e intentá de nuevo.'
