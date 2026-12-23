'use client'

import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { CarroInteractivo } from './CarroInteractivo'
import { useDatos } from './ProveedorDatos'
import { mensajeDe } from '@/lib/datos/repositorio'

export function Encabezado() {
  const { datos, esEjemplo, cerrarSesion } = useDatos()
  const [error, setError] = useState<string | null>(null)
  const { marca, modelo, anio, motor } = datos.vehiculo
  return (
    <header className="border-b border-borde bg-panel pt-[env(safe-area-inset-top)]">
      {esEjemplo && (
        <p className="bg-proximo px-4 py-2 text-center text-sm font-medium text-fondo">
          Los servicios son de ejemplo. Lo que guardés queda solo en este navegador.
        </p>
      )}
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <CarroInteractivo />
          <div className="min-w-0">
            <p className="font-semibold">
              {marca} {modelo}
            </p>
            <p className="text-sm text-tenue">
              {anio}
              {motor && ` · ${motor}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Cerrar sesión"
          className="-mr-3 grid size-12 shrink-0 place-items-center rounded-lg text-tenue"
          onClick={() => cerrarSesion().catch((e: unknown) => setError(mensajeDe(e)))}
        >
          <LogOut aria-hidden size={20} />
        </button>
      </div>
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-vencido">
          {error}
        </p>
      )}
    </header>
  )
}
