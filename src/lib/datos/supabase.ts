import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { NuevoRegistro, PlanMantenimiento, Repuesto, Vehiculo, Visita } from '../tipos.ts'
import { ErrorDatos, ErrorYaGuardado, type Repositorio } from './repositorio.ts'

const BUCKET = 'facturas'

const EXTENSIONES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'application/pdf': 'pdf',
}

/** Registra el detalle técnico en la consola y devuelve un mensaje para la persona. */
function errorDe(accion: string, causa: { message: string }, status?: number): ErrorDatos {
  console.error(accion, causa)
  if (status === 401) return new ErrorDatos('Tu sesión venció. Cerrá sesión y volvé a entrar.')
  return new ErrorDatos(`${accion} Revisá tu conexión e intentá de nuevo.`)
}

export function crearRepositorioSupabase(url: string, clave: string): Repositorio {
  // Se crea al primer uso: Next.js también ejecuta este código al prerenderizar.
  let cliente: SupabaseClient | undefined
  const db = () => (cliente ??= createBrowserClient(url, clave))

  // Un archivo conserva su nombre entre reintentos, para no subirlo dos veces.
  const nombres = new WeakMap<File, string>()

  async function subirFactura(carpeta: string, factura: File): Promise<string> {
    const nombre = nombres.get(factura) ?? `${crypto.randomUUID()}.${EXTENSIONES[factura.type] ?? 'bin'}`
    nombres.set(factura, nombre)
    const ruta = `${carpeta}/${nombre}`
    const { error } = await db().storage.from(BUCKET).upload(ruta, factura, { contentType: factura.type })
    if (error) {
      // El nombre es único: si ya existe, lo subió un intento anterior.
      const { status, statusCode } = error as { status?: number; statusCode?: string }
      const yaExiste = status === 409 || String(statusCode) === '409'
      if (!yaExiste) throw errorDe('No se pudo subir la factura, y el servicio no se guardó.', error)
    }
    return ruta
  }

  /** Sube la factura si hay una nueva y arma los parámetros, iguales para registrar y editar. */
  async function parametros(vehiculoId: string, registro: NuevoRegistro) {
    const factura = registro.factura
      ? await subirFactura(`${vehiculoId}/${registro.id}`, registro.factura)
      : registro.factura_url
    return {
      p_log_id: registro.id,
      p_vehicle_id: vehiculoId,
      p_fecha: registro.fecha,
      p_odometro_km: registro.odometro_km,
      p_items: registro.items,
      p_taller: registro.taller,
      p_numero_factura: registro.numero_factura,
      p_costo_total_crc: registro.costo_total_crc,
      p_factura_url: factura,
      p_observaciones: registro.observaciones,
    }
  }

  /** El registro ya cambió: si el archivo no se puede quitar, sobra un archivo y nada más. */
  async function quitarFactura(ruta: string) {
    const { error } = await db().storage.from(BUCKET).remove([ruta])
    if (error) console.error('No se pudo quitar la factura', ruta, error)
  }

  return {
    esEjemplo: false,

    async haySesion() {
      // Solo decide qué pantalla mostrar. Los datos los protegen las políticas RLS.
      const { data } = await db().auth.getSession()
      return data.session !== null
    },

    async iniciarSesion(correo, contrasena) {
      const { error } = await db().auth.signInWithPassword({ email: correo.trim(), password: contrasena })
      if (!error) return
      if (error.code === 'invalid_credentials') throw new ErrorDatos('El correo o la contraseña no coinciden.')
      if (error.status === 429) throw new ErrorDatos('Hubo demasiados intentos. Esperá unos minutos.')
      throw errorDe('No se pudo iniciar sesión.', error)
    },

    async cerrarSesion() {
      const { error } = await db().auth.signOut({ scope: 'local' })
      if (error) throw errorDe('No se pudo cerrar la sesión.', error)
    },

    async leerDatos() {
      const vehiculo = await db()
        .from('vehicles')
        .select('id, marca, modelo, anio, motor, fecha_compra, odometro_inicial, odometro_actual')
        .limit(1)
        .maybeSingle<Vehiculo>()
      if (vehiculo.error) throw errorDe('No se pudo leer el vehículo.', vehiculo.error, vehiculo.status)
      if (!vehiculo.data) {
        throw new ErrorDatos('Tu usuario no tiene un vehículo cargado. Falta ejecutar el script 03_seed.sql.')
      }

      const [planes, visitas, repuestos] = await Promise.all([
        db()
          .from('maintenance_plans')
          .select(
            'id, orden, nombre, categoria, intervalo_km, intervalo_meses, intervalo_km_subsecuente, intervalo_meses_subsecuente, opcional, especificacion_oem, notas',
          )
          .eq('vehicle_id', vehiculo.data.id)
          .order('orden')
          .overrideTypes<PlanMantenimiento[], { merge: false }>(),
        // De la más nueva a la más vieja: si Supabase recorta la respuesta (1.000 filas
        // por defecto), se pierden visitas viejas y no la última de cada plan.
        db()
          .from('maintenance_logs')
          .select(
            'id, fecha, odometro_km, taller, numero_factura, costo_total_crc, factura_url, observaciones, items:maintenance_log_items(plan_id, marca_repuesto)',
          )
          .eq('vehicle_id', vehiculo.data.id)
          .order('fecha', { ascending: false })
          .order('odometro_km', { ascending: false })
          .overrideTypes<Visita[], { merge: false }>(),
        // RLS ya limita los repuestos a los planes del vehículo propio.
        db()
          .from('parts_catalog')
          .select(
            'id, plan_id, nombre_repuesto, tipo, codigo_oem, marca_recomendada, cantidad, unidad, solo_original, notas_compra, verificado',
          )
          .order('nombre_repuesto')
          .overrideTypes<Repuesto[], { merge: false }>(),
      ])
      if (planes.error) throw errorDe('No se pudieron leer los planes.', planes.error, planes.status)
      if (visitas.error) throw errorDe('No se pudieron leer los servicios.', visitas.error, visitas.status)

      if (repuestos.error) throw errorDe('No se pudieron leer los repuestos.', repuestos.error, repuestos.status)

      return {
        vehiculo: vehiculo.data,
        planes: planes.data,
        visitas: visitas.data,
        repuestos: repuestos.data,
      }
    },

    async actualizarOdometro(vehiculoId, km) {
      const { data, error, status } = await db()
        .from('vehicles')
        .update({ odometro_actual: km })
        .eq('id', vehiculoId)
        .select('id')
      if (error) throw errorDe('No se pudo guardar el kilometraje.', error, status)
      // RLS no da error cuando bloquea una actualización: devuelve cero filas.
      if (data.length === 0) throw new ErrorDatos('El kilometraje no se guardó: tu usuario no puede modificar este vehículo.')
    },

    async registrarServicio(vehiculoId, registro) {
      // La función guarda la visita y su detalle juntos; un trigger sube el odómetro.
      const { error, status } = await db().rpc('registrar_servicio', await parametros(vehiculoId, registro))
      if (!error) return
      if (error.code === '23505' && error.message.includes('maintenance_logs_pkey')) throw new ErrorYaGuardado()
      throw errorDe('No se pudo confirmar el guardado del servicio.', error, status)
    },

    async editarServicio(vehiculoId, registro, facturaAnterior) {
      const cambios = await parametros(vehiculoId, registro)
      const { error, status } = await db().rpc('editar_servicio', cambios)
      if (error) throw errorDe('No se pudieron guardar los cambios.', error, status)
      if (facturaAnterior && facturaAnterior !== cambios.p_factura_url) await quitarFactura(facturaAnterior)
    },

    async eliminarServicio(visita) {
      // La base elimina también el detalle de la visita (on delete cascade).
      const { data, error, status } = await db().from('maintenance_logs').delete().eq('id', visita.id).select('id')
      if (error) throw errorDe('No se pudo eliminar el servicio.', error, status)
      if (data.length === 0) throw new ErrorDatos('El servicio no se eliminó: ya no existe o no es tuyo.')
      if (visita.factura_url) await quitarFactura(visita.factura_url)
    },

    async direccionFactura(ruta) {
      const { data, error } = await db().storage.from(BUCKET).createSignedUrl(ruta, 300)
      if (error) throw errorDe('No se pudo abrir la factura.', error)
      return data.signedUrl
    },
  }
}
