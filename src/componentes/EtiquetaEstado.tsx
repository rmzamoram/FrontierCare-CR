import { CircleAlert, CircleCheck, CircleHelp, CircleMinus, Clock, type LucideIcon } from 'lucide-react'
import type { Estado } from '@/lib/vencimientos'

export const ESTADOS: Record<Estado, { nombre: string; plural: string; color: string; Icono: LucideIcon }> = {
  vencido: { nombre: 'Vencido', plural: 'Vencidos', color: 'text-vencido', Icono: CircleAlert },
  proximo: { nombre: 'Próximo', plural: 'Próximos', color: 'text-proximo', Icono: Clock },
  al_dia: { nombre: 'Al día', plural: 'Al día', color: 'text-aldia', Icono: CircleCheck },
  sin_datos: { nombre: 'Sin datos', plural: 'Sin datos', color: 'text-tenue', Icono: CircleHelp },
  opcional: { nombre: 'Opcional', plural: 'Opcionales', color: 'text-tenue', Icono: CircleMinus },
}

export function EtiquetaEstado({ estado }: { estado: Estado }) {
  const { nombre, color, Icono } = ESTADOS[estado]
  return (
    <span className={`flex shrink-0 items-center gap-1 text-sm font-semibold ${color}`}>
      <Icono aria-hidden size={16} />
      {nombre}
    </span>
  )
}
