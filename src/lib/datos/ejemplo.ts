import type { Datos, NuevoRegistro, PlanMantenimiento, Repuesto, Visita } from '../tipos.ts'
import { hoyEnCostaRica, sumarMeses } from '../vencimientos.ts'
import { ErrorDatos, type Repositorio } from './repositorio.ts'

// Subir la versión cuando cambian los datos iniciales: quien ya abrió la app ve los nuevos.
const CLAVE_DATOS = 'frontiercare-ejemplo-datos-v5'
const CLAVE_SESION = 'frontiercare-ejemplo-sesion'

const plan = (
  id: string,
  nombre: string,
  categoria: string,
  km: number,
  meses: number,
  notas: string | null = null,
): PlanMantenimiento => ({
  id,
  orden: Number(id.slice(1)),
  nombre,
  categoria,
  intervalo_km: km,
  intervalo_meses: meses,
  intervalo_km_subsecuente: null,
  intervalo_meses_subsecuente: null,
  opcional: false,
  especificacion_oem: null,
  notas,
})

/** Los 14 planes de sql/03_seed.sql con los intervalos de sql/11_intervalos_mau.sql. Las categorías son una propuesta. */
export const PLANES: PlanMantenimiento[] = [
  plan('p01', 'Aceite de motor + filtro de aceite', 'Motor', 5000, 6),
  plan('p02', 'Filtro de aire acondicionado (cabina)', 'Filtros', 10000, 12),
  plan('p03', 'Filtro de aire del motor', 'Filtros', 15000, 12),
  plan('p04', 'Filtro de combustible', 'Filtros', 15000, 12, 'Solo original Nissan.'),
  plan('p05', 'Drenaje de agua del filtro de combustible', 'Motor', 5000, 6),
  plan('p06', 'Aditivo limpiador de inyectores diésel', 'Motor', 10000, 6, 'Agregar con el tanque bajo y llenar.'),
  plan('p07', 'Inspección de bornes de batería', 'Eléctrico', 10000, 12, 'Limpiar y aplicar grasa dieléctrica por fuera solo si hay sulfatación.'),
  plan('p08', 'Limpieza de compartimento del motor', 'Motor', 5000, 6, 'En seco, con aire a baja presión, brocha suave y paño apenas húmedo. Sin vapor ni agua a presión.'),
  plan('p09', 'Líquido de frenos', 'Frenos', 30000, 24),
  plan('p10', 'Aceite de diferenciales (delantero y trasero)', 'Transmisión', 40000, 24),
  plan('p11', 'Aceite de caja de transferencia', 'Transmisión', 40000, 24),
  plan('p12', 'Aceite de caja automática (ATF)', 'Transmisión', 50000, 48, 'Solo ATF original Nissan. Drenado y llenado por gravedad o nivelado por temperatura.'),
  plan('p13', 'Rotación y balanceo de llantas + revisión de frenos', 'Llantas', 10000, 12),
  {
    ...plan('p14', 'Refrigerante', 'Motor', 150000, 96, 'Solo premezclado 50/50 original.'),
    intervalo_km_subsecuente: 75000,
    intervalo_meses_subsecuente: 48,
  },
]

const repuesto = (
  id: string,
  plan_id: string,
  nombre_repuesto: string,
  tipo: string,
  codigo_oem: string | null,
  cantidad: number | null,
  unidad: string | null,
  notas_compra: string | null,
  solo_original = false,
): Repuesto => ({
  id,
  plan_id,
  nombre_repuesto,
  tipo,
  codigo_oem,
  marca_recomendada: null,
  cantidad,
  unidad,
  solo_original,
  notas_compra,
  verificado: false,
})

/** Los 13 repuestos de sql/03_seed.sql, con los datos de sql/04_repuestos.sql y sql/08_fluidos.sql. Ninguno está confirmado con el manual. */
export const REPUESTOS: Repuesto[] = [
  repuesto('r01', 'p01', 'Aceite de motor', 'Fluido', null, 6.7, 'L', '5W-30, API SL/SM/SN. Cantidad con cambio de filtro.'),
  repuesto('r02', 'p01', 'Filtro de aceite', 'Filtro', '15208-BN30A', 1, 'unidad', 'Alterno: 15208-EB70D. Validar con el VIN antes de comprar.'),
  repuesto('r03', 'p02', 'Filtro de cabina', 'Filtro', null, 1, 'unidad', 'Dos códigos posibles: 27277-4JA0B y 27277-5JJ0A. Validar con el VIN antes de comprar.'),
  repuesto('r04', 'p03', 'Filtro de aire del motor', 'Filtro', '16546-4JA1B', 1, 'unidad', 'Validar con el VIN antes de comprar.'),
  repuesto('r05', 'p04', 'Filtro de combustible diésel', 'Filtro', '16403-4KV0A', 1, 'unidad', 'Validar con el VIN antes de comprar.', true),
  repuesto('r06', 'p06', 'Aditivo limpiador de inyectores diésel', 'Aditivo', null, null, null, 'Para sistema Common Rail.'),
  repuesto('r07', 'p07', 'Grasa dieléctrica', 'Consumible', null, null, null, 'Solo si hay sulfatación en los bornes.'),
  repuesto('r08', 'p09', 'Líquido de frenos', 'Fluido', 'KE903-99932', 2, 'L', 'DOT 3. Código europeo, envase de 1 L: pedir el equivalente con el VIN.'),
  repuesto('r09', 'p10', 'Aceite de diferencial trasero', 'Fluido', 'KE907-99933', 2.85, 'L', '75W-90 sintético GL-5 Super-S. No es el mismo aceite del delantero. Código europeo: pedir el equivalente con el VIN.'),
  repuesto('r10', 'p10', 'Aceite de diferencial delantero', 'Fluido', null, 0.85, 'L', '80W-90 GL-5. No es el mismo aceite del trasero. Código pendiente.'),
  repuesto('r11', 'p11', 'Aceite de caja de transferencia', 'Fluido', null, 1.5, 'L', 'Nissan ATF D3M. Código pendiente.'),
  repuesto('r12', 'p12', 'ATF original Nissan', 'Fluido', 'KLE24-00002', 6, 'L', 'Matic S. Un drenado lleva de 4 a 6 L. Código europeo: pedir el equivalente con el VIN.', true),
  repuesto('r13', 'p14', 'Long Life Coolant premezclado 50/50', 'Fluido', 'KE902-00045', 10.6, 'L', 'Código europeo de la premezcla L255N. Existe otra, L248: confirmar cuál trae el vehículo. Cantidad con depósito.', true),
]

/** Vehículo con los datos reales de sql/03_seed.sql. Las visitas son inventadas. */
export function datosIniciales(hoy = hoyEnCostaRica()): Datos {
  const haceMeses = (n: number) => sumarMeses(hoy, -n)
  const visita = (id: string, meses: number, odometro_km: number, costo: number | null, planes: string[]): Visita => ({
    id,
    fecha: haceMeses(meses),
    odometro_km,
    taller: 'Taller inventado (ejemplo)',
    numero_factura: null,
    costo_total_crc: costo,
    factura_url: null,
    observaciones: null,
    items: planes.map((plan_id) => ({ plan_id, marca_repuesto: null })),
  })
  return {
    vehiculo: {
      id: 'vehiculo-ejemplo',
      marca: 'Nissan',
      modelo: 'Frontier S 4x4 AT',
      anio: 2025,
      motor: '2.5L YD25DDTi',
      odometro_actual: 29943,
      fecha_compra: '2024-12-25',
      odometro_inicial: 0,
    },
    planes: PLANES,
    visitas: [
      visita('v4', 2, 28200, 95000, ['p03', 'p04', 'p08', 'p09']),
      visita('v3', 3, 27400, null, ['p06']),
      visita('v2', 5, 25700, 60000, ['p01', 'p02', 'p05', 'p13']),
      visita('v1', 7, 23900, 45000, ['p01']),
    ],
    repuestos: REPUESTOS,
  }
}

const ordenar = (visitas: Visita[]) =>
  visitas.toSorted((a, b) => b.fecha.localeCompare(a.fecha) || b.odometro_km - a.odometro_km)

/** Agrega la visita, o la reemplaza si ya existe, y sube el odómetro si hace falta. */
export function aplicarRegistro(datos: Datos, registro: NuevoRegistro): Datos {
  // La factura no se conserva en modo de ejemplo.
  const { factura: _factura, ...visita } = registro
  return {
    ...datos,
    vehiculo: {
      ...datos.vehiculo,
      odometro_actual: Math.max(datos.vehiculo.odometro_actual ?? 0, visita.odometro_km),
    },
    visitas: ordenar([...datos.visitas.filter((v) => v.id !== visita.id), visita]),
  }
}

export function crearRepositorioEjemplo(): Repositorio {
  const leer = (): Datos => {
    const guardado = localStorage.getItem(CLAVE_DATOS)
    if (!guardado) return datosIniciales()
    try {
      return JSON.parse(guardado) as Datos
    } catch {
      return datosIniciales()
    }
  }
  const guardar = (datos: Datos) => localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos))

  return {
    esEjemplo: true,
    haySesion: async () => localStorage.getItem(CLAVE_SESION) === '1',
    iniciarSesion: async () => localStorage.setItem(CLAVE_SESION, '1'),
    cerrarSesion: async () => localStorage.removeItem(CLAVE_SESION),
    leerDatos: async () => leer(),
    actualizarOdometro: async (_vehiculoId, km) => {
      const datos = leer()
      guardar({ ...datos, vehiculo: { ...datos.vehiculo, odometro_actual: km } })
    },
    registrarServicio: async (_vehiculoId, registro) => guardar(aplicarRegistro(leer(), registro)),
    editarServicio: async (_vehiculoId, registro) => guardar(aplicarRegistro(leer(), registro)),
    eliminarServicio: async ({ id }) => {
      const datos = leer()
      guardar({ ...datos, visitas: datos.visitas.filter((v) => v.id !== id) })
    },
    direccionFactura: async () => {
      throw new ErrorDatos('Con datos de ejemplo no hay facturas guardadas.')
    },
  }
}
