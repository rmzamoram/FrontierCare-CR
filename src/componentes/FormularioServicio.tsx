'use client'

import { Paperclip, X } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useDatos } from './ProveedorDatos'
import { mensajeDe } from '@/lib/datos/repositorio'
import { formatoKm, leerEntero } from '@/lib/formato'
import { comprimirFactura } from '@/lib/imagen'
import type { Visita } from '@/lib/tipos'
import {
  autorDe,
  validarFactura,
  validarRegistro,
  type Autor,
  type CamposRegistro,
  type ErroresRegistro,
} from '@/lib/validacion'
import { hoyEnCostaRica } from '@/lib/vencimientos'

const camposVacios = (odometro: number | null): CamposRegistro => ({
  planes: [],
  marcas: {},
  fecha: hoyEnCostaRica(),
  odometro: odometro === null ? '' : String(odometro),
  autor: '',
  taller: '',
  costo: '',
  numeroFactura: '',
  observaciones: '',
})

const camposDe = (visita: Visita): CamposRegistro => ({
  planes: visita.items.map((i) => i.plan_id),
  marcas: Object.fromEntries(visita.items.map((i) => [i.plan_id, i.marca_repuesto ?? ''])),
  fecha: visita.fecha,
  odometro: String(visita.odometro_km),
  autor: autorDe(visita.taller),
  taller: autorDe(visita.taller) === 'taller' ? (visita.taller ?? '') : '',
  costo: visita.costo_total_crc === null ? '' : String(Math.round(visita.costo_total_crc)),
  numeroFactura: visita.numero_factura ?? '',
  observaciones: visita.observaciones ?? '',
})

const AUTORES: { valor: Autor; nombre: string }[] = [
  { valor: 'yo', nombre: 'Lo hice yo' },
  { valor: 'taller', nombre: 'Un taller' },
]

interface Props {
  /** Visita por editar. Sin ella, el formulario registra una nueva. */
  visita?: Visita
  alGuardar(): void
  alCancelar?(): void
}

export function FormularioServicio({ visita, alGuardar, alCancelar }: Props) {
  const { datos, registrarServicio, editarServicio, esEjemplo } = useDatos()
  const odometroActual = datos.vehiculo.odometro_actual
  const [campos, setCampos] = useState(() => (visita ? camposDe(visita) : camposVacios(odometroActual)))
  const [errores, setErrores] = useState<ErroresRegistro>({})
  const [factura, setFactura] = useState<File | null>(null)
  const [facturaGuardada, setFacturaGuardada] = useState(visita?.factura_url ?? null)
  const [errorFactura, setErrorFactura] = useState<string | null>(null)
  const [preparando, setPreparando] = useState(false)
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  // El mismo id en cada reintento evita registrar dos veces la misma visita.
  const id = useRef<string | null>(visita?.id ?? null)
  const formulario = useRef<HTMLFormElement>(null)

  const cambiar = <C extends keyof CamposRegistro>(campo: C, valor: CamposRegistro[C]) =>
    setCampos((previos) => ({ ...previos, [campo]: valor }))

  const alternarPlan = (planId: string) =>
    cambiar(
      'planes',
      campos.planes.includes(planId) ? campos.planes.filter((p) => p !== planId) : [...campos.planes, planId],
    )

  async function elegirFactura(archivo: File | undefined) {
    if (!archivo) return
    setErrorFactura(null)
    setPreparando(true)
    try {
      const lista = await comprimirFactura(archivo)
      const problema = validarFactura(lista)
      setErrorFactura(problema)
      setFactura(problema ? null : lista)
    } finally {
      setPreparando(false)
    }
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = validarRegistro(campos, hoyEnCostaRica())
    if ('errores' in resultado) {
      setErrores(resultado.errores)
      requestAnimationFrame(() => {
        formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalido="true"] input')?.focus()
      })
      return
    }
    setErrores({})
    setErrorGuardado(null)
    setGuardando(true)
    id.current ??= crypto.randomUUID()
    try {
      const registro = { ...resultado.registro, id: id.current, factura, factura_url: facturaGuardada }
      if (visita) await editarServicio(registro, visita.factura_url)
      else await registrarServicio(registro)
      alGuardar()
    } catch (e) {
      setErrorGuardado(mensajeDe(e))
      setGuardando(false)
    }
  }

  const talleres = [...new Set(datos.visitas.map((v) => v.taller).filter((t) => autorDe(t) === 'taller'))]
  const kmEscrito = leerEntero(campos.odometro)

  return (
    <form ref={formulario} onSubmit={guardar} noValidate className="space-y-6">
      <h1 className="text-xl font-bold">{visita ? 'Editar servicio' : 'Registrar servicio'}</h1>

      <fieldset data-invalido={errores.planes !== undefined} aria-describedby="error-planes">
        <legend className="mb-2 font-medium">¿Qué se hizo?</legend>
        <ul className="divide-y divide-borde rounded-xl border border-borde bg-panel">
          {datos.planes.map((plan) => {
            const elegido = campos.planes.includes(plan.id)
            return (
              <li key={plan.id} className="px-4">
                <label className="flex min-h-12 items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-acento"
                    checked={elegido}
                    onChange={() => alternarPlan(plan.id)}
                  />
                  {plan.nombre}
                </label>
                {elegido && (
                  <input
                    className="campo mb-3"
                    placeholder="Marca del repuesto o fluido (opcional)"
                    aria-label={`Marca usada en ${plan.nombre}`}
                    value={campos.marcas[plan.id] ?? ''}
                    onChange={(e) => cambiar('marcas', { ...campos.marcas, [plan.id]: e.target.value })}
                  />
                )}
              </li>
            )
          })}
        </ul>
        <MensajeError id="error-planes">{errores.planes}</MensajeError>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-medium">¿Quién lo hizo?</legend>
        <div className="grid grid-cols-2 gap-3">
          {AUTORES.map(({ valor, nombre }) => (
            <label
              key={valor}
              className="flex min-h-12 items-center gap-3 rounded-lg border border-borde bg-panel px-4 has-checked:border-acento has-checked:font-semibold"
            >
              <input
                type="radio"
                name="autor"
                className="size-5 shrink-0 accent-acento"
                checked={campos.autor === valor}
                onChange={() => cambiar('autor', valor)}
              />
              {nombre}
            </label>
          ))}
        </div>
      </fieldset>

      {campos.autor === 'taller' && (
        <Campo etiqueta="Nombre del taller" id="taller" error={errores.taller}>
          <input
            id="taller"
            className="campo"
            list="talleres"
            value={campos.taller}
            aria-invalid={errores.taller !== undefined}
            aria-describedby="error-taller"
            onChange={(e) => cambiar('taller', e.target.value)}
          />
          <datalist id="talleres">
            {talleres.map((t) => (
              <option key={t} value={t ?? ''} />
            ))}
          </datalist>
        </Campo>
      )}

      <Campo etiqueta="Fecha" id="fecha" error={errores.fecha}>
        <input
          id="fecha"
          type="date"
          className="campo"
          max={hoyEnCostaRica()}
          value={campos.fecha}
          aria-invalid={errores.fecha !== undefined}
          aria-describedby="error-fecha"
          onChange={(e) => cambiar('fecha', e.target.value)}
        />
      </Campo>

      <Campo etiqueta="Kilometraje al hacer el servicio" id="odometro" error={errores.odometro}>
        <input
          id="odometro"
          inputMode="numeric"
          className="campo tabular-nums"
          value={campos.odometro}
          aria-invalid={errores.odometro !== undefined}
          aria-describedby="error-odometro ayuda-odometro"
          onChange={(e) => cambiar('odometro', e.target.value)}
        />
        <p id="ayuda-odometro" className="mt-1 text-sm text-tenue">
          {odometroActual === null
            ? 'Todavía no hay un kilometraje guardado.'
            : kmEscrito !== null && kmEscrito > odometroActual
            ? `Al guardar, el kilometraje actual pasa de ${formatoKm(odometroActual)} a ${formatoKm(kmEscrito)}.`
            : `El kilometraje actual es ${formatoKm(odometroActual)}. Este formulario no lo baja.`}
        </p>
      </Campo>

      <Campo etiqueta="Costo total en colones (₡, opcional)" id="costo" error={errores.costo}>
        <input
          id="costo"
          inputMode="numeric"
          className="campo tabular-nums"
          value={campos.costo}
          aria-invalid={errores.costo !== undefined}
          aria-describedby="error-costo ayuda-costo"
          onChange={(e) => cambiar('costo', e.target.value)}
        />
        <p id="ayuda-costo" className="mt-1 text-sm text-tenue">
          {campos.autor === 'yo'
            ? 'Sumá lo que pagaste por filtros, aceite y otros materiales.'
            : 'Incluí los materiales y la mano de obra.'}
        </p>
      </Campo>

      <Campo etiqueta="Número de factura (opcional)" id="numero-factura">
        <input
          id="numero-factura"
          className="campo"
          value={campos.numeroFactura}
          onChange={(e) => cambiar('numeroFactura', e.target.value)}
        />
      </Campo>

      <Campo etiqueta="Notas (opcional)" id="observaciones">
        <textarea
          id="observaciones"
          rows={3}
          className="campo"
          value={campos.observaciones}
          onChange={(e) => cambiar('observaciones', e.target.value)}
        />
      </Campo>

      <div>
        <p className="font-medium">Factura (opcional)</p>
        <p className="mb-2 text-sm text-tenue">Sirve la del taller o la de la compra de filtros y aceite.</p>
        {factura || facturaGuardada ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-borde bg-panel py-1 pl-4">
            <span className="min-w-0 truncate">{factura?.name ?? 'Factura guardada'}</span>
            <button
              type="button"
              aria-label="Quitar factura"
              className="grid size-12 shrink-0 place-items-center"
              disabled={guardando}
              onClick={() => {
                setFactura(null)
                setFacturaGuardada(null)
              }}
            >
              <X aria-hidden size={20} />
            </button>
          </div>
        ) : (
          <label className="boton-secundario w-full cursor-pointer focus-within:outline-2 focus-within:outline-acento">
            <Paperclip aria-hidden size={18} />
            {preparando ? 'Preparando archivo…' : 'Adjuntar foto o PDF'}
            <input
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              disabled={preparando}
              onChange={(e) => {
                void elegirFactura(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        )}
        <MensajeError id="error-factura">{errorFactura}</MensajeError>
        {esEjemplo && factura && (
          <p className="mt-1 text-sm text-tenue">Con datos de ejemplo, la factura no se guarda.</p>
        )}
      </div>

      {errorGuardado && (
        <p role="alert" className="text-vencido">
          {errorGuardado}
        </p>
      )}
      <div className="flex gap-3">
        {alCancelar && (
          <button type="button" className="boton-secundario flex-1" onClick={alCancelar} disabled={guardando}>
            Cancelar
          </button>
        )}
        <button type="submit" className="boton flex-1" disabled={guardando || preparando}>
          {guardando ? 'Guardando…' : visita ? 'Guardar cambios' : 'Guardar servicio'}
        </button>
      </div>
    </form>
  )
}

function Campo({
  etiqueta,
  id,
  error,
  children,
}: {
  etiqueta: string
  id: string
  error?: string | undefined
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {etiqueta}
      </label>
      {children}
      <MensajeError id={`error-${id}`}>{error}</MensajeError>
    </div>
  )
}

function MensajeError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} aria-live="polite" className="mt-1 text-sm text-vencido empty:hidden">
      {children}
    </p>
  )
}
