'use client'

import Link from 'next/link'
import { useState } from 'react'
import { FormularioServicio } from '@/componentes/FormularioServicio'

export default function PaginaRegistrar() {
  const [guardado, setGuardado] = useState(false)
  if (!guardado) return <FormularioServicio alGuardar={() => setGuardado(true)} />

  return (
    <div role="status" className="rounded-xl border border-borde bg-panel p-6">
      <h1 className="text-xl font-bold">Servicio registrado</h1>
      <p className="mt-2 text-tenue">El panel ya usa esta fecha y este kilometraje.</p>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/" className="boton">
          Ver el resumen
        </Link>
        <button type="button" className="boton-secundario" onClick={() => setGuardado(false)}>
          Registrar otro servicio
        </button>
      </div>
    </div>
  )
}
