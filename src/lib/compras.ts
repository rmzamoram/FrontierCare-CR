import type { FilaPanel } from './panel.ts'
import type { Repuesto } from './tipos.ts'

export interface GrupoCompra {
  fila: FilaPanel
  repuestos: Repuesto[]
}

/**
 * Agrupa los repuestos por plan, en el orden de urgencia del panel. Con soloPendientes
 * deja los planes vencidos y próximos; los opcionales solo aparecen en la lista completa.
 */
export function armarCompras(
  filas: readonly FilaPanel[],
  repuestos: readonly Repuesto[],
  soloPendientes: boolean,
): GrupoCompra[] {
  return filas
    .filter((f) => !soloPendientes || f.estado === 'vencido' || f.estado === 'proximo')
    .map((fila) => ({ fila, repuestos: repuestos.filter((r) => r.plan_id === fila.plan_id) }))
    .filter((g) => g.repuestos.length > 0)
}
