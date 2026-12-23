'use client'

import { ClipboardPlus, Gauge, History, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const SECCIONES = [
  { ruta: '/', nombre: 'Resumen', Icono: Gauge },
  { ruta: '/registrar', nombre: 'Registrar', Icono: ClipboardPlus },
  { ruta: '/historial', nombre: 'Historial', Icono: History },
  { ruta: '/repuestos', nombre: 'Repuestos', Icono: ShoppingCart },
]

export function Navegacion() {
  const actual = usePathname()
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-borde bg-panel pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-xl">
        {SECCIONES.map(({ ruta, nombre, Icono }) => {
          const activa = actual === ruta
          return (
            <li key={ruta} className="flex-1">
              <Link
                href={ruta}
                aria-current={activa ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-sm ${
                  activa ? 'font-semibold text-acento' : 'text-tenue'
                }`}
              >
                <Icono aria-hidden size={22} />
                {nombre}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
