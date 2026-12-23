import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { aplicarRegistro, datosIniciales } from '../src/lib/datos/ejemplo.ts'
import { armarCompras } from '../src/lib/compras.ts'
import { aniosDe, filtrarVisitas, SIN_FILTROS, sumarCostos, textoAutor } from '../src/lib/historial.ts'
import { leerEntero, textoDiasRestantes, textoIntervalo, textoKmRestantes } from '../src/lib/formato.ts'
import { armarPanel } from '../src/lib/panel.ts'
import type { Datos } from '../src/lib/tipos.ts'
import { validarFactura, validarOdometro, validarRegistro, type CamposRegistro } from '../src/lib/validacion.ts'

const HOY = '2026-12-23'
const campos: CamposRegistro = {
  planes: ['p01', 'p05'],
  marcas: { p01: ' Marca A ' },
  fecha: HOY,
  odometro: '30.100',
  autor: '',
  taller: '',
  costo: '45 000',
  numeroFactura: '',
  observaciones: '',
}

/** Hoy ningún plan real es opcional, pero la columna existe: se prueba marcando uno. */
const conOpcional = (datos: Datos, id: string): Datos => ({
  ...datos,
  planes: datos.planes.map((p) => (p.id === id ? { ...p, opcional: true } : p)),
})

describe('leerEntero', () => {
  it('acepta números con o sin separador de miles', () => {
    for (const texto of ['12450', '12.450', '12,450', '12 450', ' 12450 ']) assert.equal(leerEntero(texto), 12450)
  })
  it('rechaza decimales, negativos y texto', () => {
    for (const texto of ['', '12.5', '12450.50', '-5', '1.24.50', '12km']) assert.equal(leerEntero(texto), null)
  })
})

describe('textos de vencimiento', () => {
  it('distingue pendiente, hoy y pasado', () => {
    assert.equal(textoDiasRestantes(1), 'Falta 1 día')
    assert.equal(textoDiasRestantes(0), 'Toca hoy')
    assert.equal(textoDiasRestantes(-3), 'Pasado por 3 días')
    assert.match(textoKmRestantes(-200), /^Pasado por 200 km$/)
  })
})

describe('intervalos', () => {
  it('muestra años enteros como años', () => {
    const texto = (km: number, meses: number) => textoIntervalo(km, meses).replace(/\s/g, ' ')
    assert.match(texto(5000, 6), /km o 6 meses$/)
    assert.match(texto(10000, 12), /km o 1 año$/)
    assert.match(texto(40000, 24), /km o 2 años$/)
    assert.match(texto(150000, 96), /km u 8 años$/)
  })
  it('el refrigerante cambia de intervalo después del primer cambio', () => {
    const datos = datosIniciales(HOY)
    const intervalo = (d: Datos) => armarPanel(d, HOY).filas.find((f) => f.plan_id === 'p14')?.intervalo
    assert.deepEqual(intervalo(datos), { km: 150000, meses: 96, esPrimerCambio: true })
    const visita = { ...datos.visitas[0]!, id: 'x', items: [{ plan_id: 'p14', marca_repuesto: null }] }
    const hecho = { ...datos, visitas: [visita, ...datos.visitas] }
    assert.deepEqual(intervalo(hecho), { km: 75000, meses: 48, esPrimerCambio: false })
  })
})

describe('próximo servicio', () => {
  const visita = (fecha: string, odometro_km: number, planes: string[]) => ({
    ...datosIniciales(HOY).visitas[0]!,
    id: fecha,
    fecha,
    odometro_km,
    items: planes.map((plan_id) => ({ plan_id, marca_repuesto: null })),
  })
  const datos = { ...datosIniciales(HOY), visitas: [visita('2026-07-08', 25000, ['p01'])] }
  const panel = armarPanel(datos, HOY)

  it('lo marca el aceite', () => {
    assert.deepEqual(panel.siguiente, { km: 30000, fecha: '2027-01-08', vencido: false })
  })
  it('transfer es próximo por tiempo, no por kilometraje', () => {
    const transfer = panel.filas.find((f) => f.plan_id === 'p11')!
    assert.equal(transfer.estado, 'proximo')
    assert.equal(transfer.calculo?.limite, 'tiempo')
  })
  it('con plazo de 48 meses, transfer queda al día a los 40.000 km', () => {
    const planes = datos.planes.map((p) => (p.id === 'p11' ? { ...p, intervalo_meses: 48 } : p))
    assert.equal(armarPanel({ ...datos, planes }, HOY).filas.find((f) => f.plan_id === 'p11')?.estado, 'al_dia')
  })
})

describe('validaciones', () => {
  it('arma el registro con los campos opcionales vacíos en null', () => {
    const resultado = validarRegistro(campos, HOY)
    assert.ok('registro' in resultado)
    assert.equal(resultado.registro.odometro_km, 30100)
    assert.equal(resultado.registro.costo_total_crc, 45000)
    assert.equal(resultado.registro.taller, null)
    assert.deepEqual(resultado.registro.items, [
      { plan_id: 'p01', marca_repuesto: 'Marca A' },
      { plan_id: 'p05', marca_repuesto: null },
    ])
  })
  it('distingue costo desconocido de costo cero', () => {
    const costoDe = (costo: string) => {
      const r = validarRegistro({ ...campos, costo }, HOY)
      return 'registro' in r ? r.registro.costo_total_crc : 'error'
    }
    assert.equal(costoDe(''), null)
    assert.equal(costoDe('0'), 0)
    assert.equal(costoDe('abc'), 'error')
  })
  it('guarda quién hizo el servicio', () => {
    const tallerDe = (autor: CamposRegistro['autor'], taller: string) => {
      const r = validarRegistro({ ...campos, autor, taller }, HOY)
      return 'registro' in r ? r.registro.taller : r.errores.taller
    }
    // El texto exacto lo comparte el script que carga el historial.
    assert.equal(tallerDe('yo', 'Los Conejos'), 'Hecho por mí')
    assert.equal(tallerDe('taller', ' Los Conejos '), 'Los Conejos')
    assert.equal(tallerDe('taller', ' '), 'Escribí el nombre del taller.')
    assert.equal(tallerDe('', ''), null)
    assert.equal(textoAutor('Hecho por mí'), 'Hecho por mí')
    assert.equal(textoAutor('Los Conejos'), 'Taller: Los Conejos')
    assert.equal(textoAutor(null), 'Sin indicar quién lo hizo')
  })
  it('informa todos los errores juntos', () => {
    const r = validarRegistro({ ...campos, planes: [], fecha: '2026-12-24', odometro: 'x', costo: 'x' }, HOY)
    assert.ok('errores' in r)
    assert.deepEqual(Object.keys(r.errores).sort(), ['costo', 'fecha', 'odometro', 'planes'])
  })
  it('limita odómetro y factura', () => {
    assert.ok('error' in validarOdometro('9999999'))
    assert.equal(validarFactura({ type: 'application/pdf', size: 1000 }), null)
    assert.ok(validarFactura({ type: 'text/html', size: 1000 }))
    assert.ok(validarFactura({ type: 'application/pdf', size: 11 * 1024 * 1024 }))
  })
})

describe('panel y registro', () => {
  const datos = datosIniciales(HOY)

  it('cuenta los 14 planes y pone primero los vencidos', () => {
    const { filas, conteo } = armarPanel(datos, HOY)
    assert.equal(filas.length, 14)
    assert.equal(conteo.vencido + conteo.proximo + conteo.al_dia + conteo.sin_datos, 14)
    // p07 nunca se registró: cuenta desde la entrega y ya pasó los 10.000 km.
    assert.equal(filas[0]?.plan_id, 'p07')
    assert.equal(filas[0]?.estado, 'vencido')
  })
  it('un plan opcional queda al final y no cuenta como vencido', () => {
    const { filas, conteo } = armarPanel(conOpcional(datos, 'p07'), HOY)
    assert.equal(filas.at(-1)?.plan_id, 'p07')
    assert.equal(conteo.opcional, 1)
    assert.equal(conteo.vencido, armarPanel(datos, HOY).conteo.vencido - 1)
  })
  it('un servicio nuevo recalcula sus planes y sube el odómetro', () => {
    const r = validarRegistro(campos, HOY)
    assert.ok('registro' in r)
    const nuevos = aplicarRegistro(datos, { ...r.registro, id: 'x', factura: null, factura_url: null })
    assert.equal(nuevos.vehiculo.odometro_actual, 30100)
    const fila = armarPanel(nuevos, HOY).filas.find((f) => f.plan_id === 'p01')
    // Recién hecho, el aceite pasa a marcar el siguiente servicio.
    assert.equal(fila?.estado, 'proximo')
    assert.equal(fila?.calculo?.proximo_km, 35100)
  })
  it('un servicio viejo no baja el odómetro', () => {
    const r = validarRegistro({ ...campos, odometro: '20000', fecha: '2026-01-10' }, HOY)
    assert.ok('registro' in r)
    const nuevos = aplicarRegistro(datos, { ...r.registro, id: 'x', factura: null, factura_url: null })
    assert.equal(nuevos.vehiculo.odometro_actual, 29943)
  })
  it('sin odómetro no inventa vencimientos', () => {
    const vehiculo = { ...datos.vehiculo, odometro_actual: null }
    assert.equal(armarPanel({ ...datos, vehiculo }, HOY).conteo.sin_datos, 14)
  })
})

describe('historial', () => {
  const datos = datosIniciales(HOY)
  const ids = (f: Partial<typeof SIN_FILTROS>) => filtrarVisitas(datos, { ...SIN_FILTROS, ...f }).map((v) => v.id)

  it('filtra por servicio, año y texto sin tildes', () => {
    assert.deepEqual(ids({}), ['v4', 'v3', 'v2', 'v1'])
    assert.deepEqual(ids({ planId: 'p01' }), ['v2', 'v1'])
    assert.deepEqual(ids({ anio: '2025' }), [])
    assert.deepEqual(ids({ texto: 'LIQUIDO frenos' }), ['v4'])
    assert.deepEqual(ids({ texto: 'liquido', planId: 'p01' }), [])
  })
  it('suma costos y no esconde las visitas sin costo', () => {
    assert.deepEqual(sumarCostos(datos.visitas), { total: 200000, sinCosto: 1 })
    assert.deepEqual(aniosDe(datos.visitas), ['2026'])
  })
  it('editar reemplaza la visita en vez de duplicarla', () => {
    const editada = aplicarRegistro(datos, { ...datos.visitas[0]!, costo_total_crc: 1, factura: null })
    assert.equal(editada.visitas.length, 4)
    assert.equal(sumarCostos(editada.visitas).total, 105001)
  })
})

describe('lista de compras', () => {
  const datos = datosIniciales(HOY)
  const { filas } = armarPanel(datos, HOY)

  it('un plan opcional vencido solo aparece en la lista completa', () => {
    const { filas: conUno } = armarPanel(conOpcional(datos, 'p07'), HOY)
    const aparece = (soloPendientes: boolean) =>
      armarCompras(conUno, datos.repuestos, soloPendientes).some((g) => g.fila.plan_id === 'p07')
    assert.equal(aparece(true), false)
    assert.equal(aparece(false), true)
  })
  it('por defecto trae solo vencidos y próximos', () => {
    const grupos = armarCompras(filas, datos.repuestos, true)
    assert.deepEqual(grupos.map((g) => g.fila.plan_id), ['p07', 'p10', 'p11', 'p01'])
  })
  it('la lista completa incluye los 13 repuestos', () => {
    const grupos = armarCompras(filas, datos.repuestos, false)
    assert.equal(grupos.flatMap((g) => g.repuestos).length, 13)
  })
})
