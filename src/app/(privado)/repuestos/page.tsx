'use client'

import { useState } from 'react'
import { EtiquetaEstado } from '@/componentes/EtiquetaEstado'
import { useDatos } from '@/componentes/ProveedorDatos'
import { armarCompras } from '@/lib/compras'
import { formatoCantidad, formatoFecha, formatoKm } from '@/lib/formato'
import { armarPanel } from '@/lib/panel'
import type { Repuesto } from '@/lib/tipos'
import { hoyEnCostaRica } from '@/lib/vencimientos'

const VISTAS = [
  { soloPendientes: true, nombre: 'Próximo servicio' },
  { soloPendientes: false, nombre: 'Todos' },
]

export default function PaginaRepuestos() {
  const { datos } = useDatos()
  const [soloPendientes, setSoloPendientes] = useState(true)
  const { filas, siguiente } = armarPanel(datos, hoyEnCostaRica())
  const grupos = armarCompras(filas, datos.repuestos, soloPendientes)

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Repuestos por comprar</h1>
      <div role="group" aria-label="Qué repuestos ver" className="flex gap-3">
        {VISTAS.map((vista) => {
          const activa = vista.soloPendientes === soloPendientes
          return (
            <button
              key={vista.nombre}
              type="button"
              aria-pressed={activa}
              className={`${activa ? 'boton' : 'boton-secundario'} flex-1`}
              onClick={() => setSoloPendientes(vista.soloPendientes)}
            >
              {vista.nombre}
            </button>
          )
        })}
      </div>

      {soloPendientes && (
        <p className="text-sm text-tenue">
          {siguiente
            ? `Lo vencido y lo que toca en el servicio de los ${formatoKm(siguiente.km)} o del ${formatoFecha(siguiente.fecha)}.`
            : 'Lo vencido y lo que vence pronto.'}
        </p>
      )}

      {grupos.length === 0 && (
        <p className="rounded-xl border border-borde bg-panel p-4">
          {soloPendientes ? 'No hay repuestos por comprar para el próximo servicio.' : 'El catálogo está vacío.'}
        </p>
      )}

      {grupos.map(({ fila, repuestos }) => (
        <section key={fila.plan_id} className="rounded-xl border border-borde bg-panel">
          <div className="flex items-start justify-between gap-3 border-b border-borde p-4">
            <h2 className="font-semibold">{fila.plan.nombre}</h2>
            <EtiquetaEstado estado={fila.estado} />
          </div>
          <ul className="divide-y divide-borde">
            {repuestos.map((r) => (
              <FilaRepuesto key={r.id} repuesto={r} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function FilaRepuesto({ repuesto: r }: { repuesto: Repuesto }) {
  return (
    <li className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-medium">{r.nombre_repuesto}</h3>
        <p className="shrink-0 text-sm tabular-nums">
          {r.cantidad === null ? 'Cantidad pendiente' : formatoCantidad(r.cantidad, r.unidad)}
        </p>
      </div>
      <p className="text-sm text-tenue">
        {r.tipo}
        {r.solo_original && ' · Solo original Nissan'}
        {r.marca_recomendada && ` · ${r.marca_recomendada}`}
      </p>
      {r.codigo_oem && (
        <p className="mt-2">
          Código: <span className="font-mono select-all">{r.codigo_oem}</span>
        </p>
      )}
      {r.notas_compra && <p className="mt-2 text-sm">{r.notas_compra}</p>}
      {!r.verificado && (
        <p className="mt-2 text-sm text-proximo">Sin confirmar con el manual. Verificalo antes de comprar.</p>
      )}
    </li>
  )
}
