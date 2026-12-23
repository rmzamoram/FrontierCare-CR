'use client'

import { FileText, Pencil, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { FormularioServicio } from '@/componentes/FormularioServicio'
import { useDatos } from '@/componentes/ProveedorDatos'
import { obtenerRepositorio } from '@/lib/datos'
import { mensajeDe } from '@/lib/datos/repositorio'
import { formatoColones, formatoFecha, formatoKm } from '@/lib/formato'
import { aniosDe, filtrarVisitas, sumarCostos, textoAutor, SIN_FILTROS, type FiltrosHistorial } from '@/lib/historial'
import type { Visita } from '@/lib/tipos'

export default function PaginaHistorial() {
  const { datos } = useDatos()
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [enEdicion, setEnEdicion] = useState<Visita | null>(null)

  if (enEdicion) {
    const cerrar = () => setEnEdicion(null)
    return <FormularioServicio key={enEdicion.id} visita={enEdicion} alGuardar={cerrar} alCancelar={cerrar} />
  }

  const cambiar = (cambio: Partial<FiltrosHistorial>) => setFiltros((previos) => ({ ...previos, ...cambio }))
  const visibles = filtrarVisitas(datos, filtros)
  const filtrando = Object.values(filtros).some((v) => v.trim() !== '')
  const general = sumarCostos(datos.visitas)
  const filtrado = sumarCostos(visibles)

  if (datos.visitas.length === 0) {
    return (
      <div className="rounded-xl border border-borde bg-panel p-6">
        <h1 className="text-xl font-bold">Historial</h1>
        <p className="mt-2 text-tenue">Todavía no hay servicios registrados.</p>
        <Link href="/registrar" className="boton mt-6 w-full">
          Registrar el primero
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Historial</h1>

      <dl className="space-y-3 rounded-xl border border-borde bg-panel p-4">
        <Total titulo="Total invertido" {...general} />
        {filtrando && <Total titulo="Total de las visitas filtradas" {...filtrado} />}
      </dl>

      <div className="space-y-3">
        <input
          type="search"
          className="campo"
          aria-label="Buscar en el historial"
          placeholder="Buscar taller, marca, factura o nota"
          value={filtros.texto}
          onChange={(e) => cambiar({ texto: e.target.value })}
        />
        <div className="grid grid-cols-[2fr_1fr] gap-3">
          <select
            className="campo"
            aria-label="Filtrar por servicio"
            value={filtros.planId}
            onChange={(e) => cambiar({ planId: e.target.value })}
          >
            <option value="">Todos los servicios</option>
            {datos.planes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          <select
            className="campo"
            aria-label="Filtrar por año"
            value={filtros.anio}
            onChange={(e) => cambiar({ anio: e.target.value })}
          >
            <option value="">Años</option>
            {aniosDe(datos.visitas).map((anio) => (
              <option key={anio}>{anio}</option>
            ))}
          </select>
        </div>
        <p role="status" className="text-sm text-tenue">
          {visibles.length === 1 ? '1 visita' : `${visibles.length} visitas`}
        </p>
      </div>

      {visibles.length > 0 ? (
        <ul className="space-y-3">
          {visibles.map((visita) => (
            <TarjetaVisita key={visita.id} visita={visita} alEditar={() => setEnEdicion(visita)} />
          ))}
        </ul>
      ) : (
        <button type="button" className="boton-secundario w-full" onClick={() => setFiltros(SIN_FILTROS)}>
          Quitar filtros
        </button>
      )}
    </div>
  )
}

function Total({ titulo, total, sinCosto }: { titulo: string; total: number; sinCosto: number }) {
  return (
    <div>
      <dt className="text-sm text-tenue">{titulo}</dt>
      <dd>
        <span className="text-2xl font-bold tabular-nums">{formatoColones(total)}</span>
        {sinCosto > 0 && (
          <span className="block text-sm text-tenue">
            {sinCosto === 1 ? 'Falta el costo de 1 visita.' : `Falta el costo de ${sinCosto} visitas.`}
          </span>
        )}
      </dd>
    </div>
  )
}

function TarjetaVisita({ visita, alEditar }: { visita: Visita; alEditar(): void }) {
  const { datos, eliminarServicio } = useDatos()
  const [confirmando, setConfirmando] = useState(false)
  const [ocupada, setOcupada] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nombre = (planId: string) => datos.planes.find((p) => p.id === planId)?.nombre ?? 'Plan desconocido'

  async function eliminar() {
    setOcupada(true)
    setError(null)
    try {
      await eliminarServicio(visita)
    } catch (e) {
      setError(mensajeDe(e))
      setOcupada(false)
    }
  }

  async function verFactura(ruta: string) {
    setError(null)
    // La ventana se abre antes de esperar la dirección: después, el celular la bloquea.
    const ventana = window.open('', '_blank')
    if (ventana) ventana.opener = null
    try {
      const direccion = await obtenerRepositorio().direccionFactura(ruta)
      if (ventana) ventana.location.href = direccion
      else window.location.assign(direccion)
    } catch (e) {
      ventana?.close()
      setError(mensajeDe(e))
    }
  }

  return (
    <li className="rounded-xl border border-borde bg-panel p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{formatoFecha(visita.fecha)}</h2>
        <p className="tabular-nums">
          {visita.costo_total_crc === null ? 'Sin costo registrado' : formatoColones(visita.costo_total_crc)}
        </p>
      </div>
      <p className="text-sm text-tenue">
        {formatoKm(visita.odometro_km)}
        {visita.numero_factura && ` · Factura ${visita.numero_factura}`}
      </p>
      <p className="mt-1 text-sm font-medium">{textoAutor(visita.taller)}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        {visita.items.map((item) => (
          <li key={item.plan_id}>
            {nombre(item.plan_id)}
            {item.marca_repuesto && <span className="text-tenue"> ({item.marca_repuesto})</span>}
          </li>
        ))}
      </ul>
      {visita.observaciones && <p className="mt-3 text-sm whitespace-pre-line">{visita.observaciones}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-vencido">
          {error}
        </p>
      )}
      {confirmando ? (
        <div className="mt-4 border-t border-borde pt-4">
          <p>
            ¿Eliminar esta visita{visita.factura_url ? ' y su factura' : ''}? No se puede deshacer. El kilometraje actual no
            cambia.
          </p>
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              className="boton-secundario flex-1"
              onClick={() => setConfirmando(false)}
              disabled={ocupada}
            >
              Cancelar
            </button>
            <button type="button" className="boton-secundario flex-1 text-vencido" onClick={eliminar} disabled={ocupada}>
              {ocupada ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {visita.factura_url && (
            <button type="button" className="boton-secundario" onClick={() => verFactura(visita.factura_url!)}>
              <FileText aria-hidden size={18} />
              Factura
            </button>
          )}
          <button type="button" className="boton-secundario" onClick={alEditar}>
            <Pencil aria-hidden size={18} />
            Editar
          </button>
          <button type="button" className="boton-secundario" onClick={() => setConfirmando(true)}>
            <Trash2 aria-hidden size={18} />
            Eliminar
          </button>
        </div>
      )}
    </li>
  )
}
