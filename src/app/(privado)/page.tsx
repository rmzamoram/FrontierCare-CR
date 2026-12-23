'use client'

import { ESTADOS, EtiquetaEstado } from '@/componentes/EtiquetaEstado'
import { Odometro } from '@/componentes/Odometro'
import { useDatos } from '@/componentes/ProveedorDatos'
import {
  formatoFecha,
  formatoKm,
  textoDiasRestantes,
  textoIntervalo,
  textoKmRestantes,
  textoPlazo,
} from '@/lib/formato'
import { armarPanel, type FilaPanel } from '@/lib/panel'
import { hoyEnCostaRica, type Estado, type SiguienteServicio } from '@/lib/vencimientos'

const GRUPOS: { estado: Estado; titulo: string }[] = [
  { estado: 'vencido', titulo: 'Vencidos' },
  { estado: 'proximo', titulo: 'Tocan en el próximo servicio' },
  { estado: 'sin_datos', titulo: 'Sin datos' },
  { estado: 'al_dia', titulo: 'Al día' },
]

export default function PaginaResumen() {
  const { datos } = useDatos()
  const { filas, conteo, siguiente } = armarPanel(datos, hoyEnCostaRica())
  const opcionales = filas.filter((f) => f.estado === 'opcional')

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Resumen de mantenimiento</h1>
      <Odometro />
      {siguiente && <ProximoServicio siguiente={siguiente} />}

      <dl className="grid grid-cols-3 gap-3">
        {(['vencido', 'proximo', 'al_dia'] as const).map((estado) => {
          const { plural, color } = ESTADOS[estado]
          return (
            <div key={estado} className="flex flex-col-reverse rounded-xl border border-borde bg-panel p-3 text-center">
              <dt className="text-sm text-tenue">{plural}</dt>
              <dd className={`text-3xl font-bold tabular-nums ${color}`}>{conteo[estado]}</dd>
            </div>
          )
        })}
      </dl>

      {datos.vehiculo.odometro_actual === null && (
        <p className="text-sm text-tenue">Cargá el kilometraje actual para calcular los vencimientos.</p>
      )}
      {datos.vehiculo.odometro_actual !== null && conteo.sin_datos > 0 && (
        <p className="text-sm text-tenue">
          {conteo.sin_datos === 1 ? 'Hay 1 plan sin datos' : `Hay ${conteo.sin_datos} planes sin datos`} para calcular
          el vencimiento. Falta la fecha de compra o el kilometraje inicial del vehículo; también podés registrar su
          último servicio.
        </p>
      )}

      {GRUPOS.filter(({ estado }) => conteo[estado] > 0).map(({ estado, titulo }) => (
        <section key={estado} aria-labelledby={`titulo-${estado}`}>
          <h2 id={`titulo-${estado}`} className="mb-3 text-lg font-semibold">
            {titulo}
          </h2>
          <ul className="divide-y divide-borde rounded-xl border border-borde bg-panel">
            {filas
              .filter((f) => f.estado === estado)
              .map((fila) => (
                <FilaPlan key={fila.plan_id} fila={fila} />
              ))}
          </ul>
        </section>
      ))}

      {opcionales.length > 0 && (
        <section aria-labelledby="titulo-opcionales">
          <h2 id="titulo-opcionales" className="mb-3 text-lg font-semibold">
            Opcionales
          </h2>
          <ul className="divide-y divide-borde rounded-xl border border-borde bg-panel">
            {opcionales.map(({ plan }) => (
              <li key={plan.id} className="p-4">
                <h3 className="font-medium">{plan.nombre}</h3>
                <p className="mt-1 text-sm text-tenue">Podés registrarlo, pero no genera aviso de vencimiento.</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function ProximoServicio({ siguiente: { km, fecha, vencido } }: { siguiente: SiguienteServicio }) {
  return (
    <section aria-labelledby="titulo-proximo" className="rounded-xl border border-borde bg-panel p-4">
      <h2 id="titulo-proximo" className="text-sm text-tenue">
        Próximo servicio
      </h2>
      <p className="mt-1 text-xl font-bold">
        {vencido ? 'Tocaba a los' : 'A los'} {formatoKm(km)} o el {formatoFecha(fecha)}
      </p>
      {vencido && <p className="mt-1 text-sm text-vencido">Está atrasado.</p>}
    </section>
  )
}

function FilaPlan({ fila: { plan, estado, calculo, intervalo } }: { fila: FilaPanel }) {
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium">{plan.nombre}</h3>
        <EtiquetaEstado estado={estado} />
      </div>
      <p className="mt-1 text-sm">
        {intervalo.esPrimerCambio ? 'Primer cambio a los' : 'Cada'} {textoIntervalo(intervalo.km, intervalo.meses)}
      </p>
      {/* En negrita, el límite que marca el estado. */}
      {calculo && (
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-tenue">A los {formatoKm(calculo.proximo_km)}</dt>
            <dd className={`tabular-nums ${calculo.limite === 'km' ? 'font-semibold' : ''}`}>
              {textoKmRestantes(calculo.km_restantes)}
            </dd>
          </div>
          <div>
            <dt className="text-tenue">
              Al cumplir {textoPlazo(intervalo.meses)}, el {formatoFecha(calculo.proxima_fecha)}
            </dt>
            <dd className={`tabular-nums ${calculo.limite === 'tiempo' ? 'font-semibold' : ''}`}>
              {textoDiasRestantes(calculo.dias_restantes)}
            </dd>
          </div>
        </dl>
      )}
    </li>
  )
}
