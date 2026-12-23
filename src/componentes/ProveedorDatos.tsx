'use client'

import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { obtenerRepositorio } from '@/lib/datos'
import { ErrorYaGuardado, mensajeDe } from '@/lib/datos/repositorio'
import type { Datos, NuevoRegistro, Visita } from '@/lib/tipos'

interface ContextoDatos {
  datos: Datos
  esEjemplo: boolean
  actualizarOdometro(km: number): Promise<void>
  registrarServicio(registro: NuevoRegistro): Promise<void>
  editarServicio(registro: NuevoRegistro, facturaAnterior: string | null): Promise<void>
  eliminarServicio(visita: Visita): Promise<void>
  cerrarSesion(): Promise<void>
}

const Contexto = createContext<ContextoDatos | null>(null)

export function useDatos(): ContextoDatos {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useDatos se usa dentro de ProveedorDatos')
  return valor
}

export function ProveedorDatos({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const repo = obtenerRepositorio()
    if (!(await repo.haySesion())) {
      router.replace('/login')
      return
    }
    setDatos(await repo.leerDatos())
    setError(null)
  }, [router])

  const cargarOMostrarError = useCallback(() => {
    cargar().catch((e: unknown) => setError(mensajeDe(e)))
  }, [cargar])

  useEffect(() => {
    cargarOMostrarError()
    // La app instalada queda abierta por días: al volver, recalcula fechas y datos.
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargarOMostrarError()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [cargarOMostrarError])

  const cerrarSesion = useCallback(async () => {
    await obtenerRepositorio().cerrarSesion()
    router.replace('/login')
  }, [router])

  const vehiculoId = datos?.vehiculo.id
  const valor = useMemo<ContextoDatos | null>(() => {
    if (!datos || !vehiculoId) return null
    const repo = obtenerRepositorio()
    return {
      datos,
      esEjemplo: repo.esEjemplo,
      actualizarOdometro: async (km) => {
        await repo.actualizarOdometro(vehiculoId, km)
        // Ya se guardó: si falla solo la relectura, no se informa como error de guardado.
        cargarOMostrarError()
      },
      registrarServicio: async (registro) => {
        try {
          await repo.registrarServicio(vehiculoId, registro)
        } catch (e) {
          if (e instanceof ErrorYaGuardado) cargarOMostrarError()
          throw e
        }
        cargarOMostrarError()
      },
      editarServicio: async (registro, facturaAnterior) => {
        await repo.editarServicio(vehiculoId, registro, facturaAnterior)
        cargarOMostrarError()
      },
      eliminarServicio: async (visita) => {
        await repo.eliminarServicio(visita)
        cargarOMostrarError()
      },
      cerrarSesion,
    }
  }, [datos, vehiculoId, cargarOMostrarError, cerrarSesion])

  return (
    <>
      {error && (
        <div role="alert" className="m-4 rounded-lg border border-vencido bg-panel p-4">
          <p>{error}</p>
          <div className="mt-3 flex gap-3">
            <button type="button" className="boton-secundario flex-1" onClick={cargarOMostrarError}>
              Reintentar
            </button>
            <button
              type="button"
              className="boton-secundario flex-1"
              onClick={() => cerrarSesion().catch((e: unknown) => setError(mensajeDe(e)))}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
      {valor ? (
        <Contexto value={valor}>{children}</Contexto>
      ) : (
        !error && (
          <p role="status" className="p-8 text-center text-tenue">
            Cargando…
          </p>
        )
      )}
    </>
  )
}
