'use client'

import { Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useDatos } from './ProveedorDatos'
import { mensajeDe } from '@/lib/datos/repositorio'
import { formatoKm } from '@/lib/formato'
import { validarOdometro } from '@/lib/validacion'

export function Odometro() {
  const { datos, actualizarOdometro } = useDatos()
  const { odometro_actual: actual, odometro_inicial: inicial } = datos.vehiculo
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** Valor menor al actual que espera un segundo toque para confirmarse. */
  const [porConfirmar, setPorConfirmar] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)

  function cerrar() {
    setEditando(false)
    setError(null)
    setPorConfirmar(null)
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = validarOdometro(texto)
    if ('error' in resultado) {
      setError(resultado.error)
      return
    }
    if (inicial !== null && resultado.valor < inicial) {
      setError(`No puede ser menos que los ${formatoKm(inicial)} con los que recibiste el vehículo.`)
      return
    }
    if (actual !== null && resultado.valor < actual && porConfirmar !== resultado.valor) {
      setError(null)
      setPorConfirmar(resultado.valor)
      return
    }
    setGuardando(true)
    try {
      if (resultado.valor !== actual) await actualizarOdometro(resultado.valor)
      cerrar()
    } catch (e) {
      setError(mensajeDe(e))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section aria-labelledby="titulo-odometro" className="rounded-xl border border-borde bg-panel p-4">
      <h2 id="titulo-odometro" className="text-sm text-tenue">
        Kilometraje actual
      </h2>
      {editando ? (
        <form onSubmit={guardar} noValidate className="mt-2 space-y-3">
          <input
            className="campo text-xl tabular-nums"
            inputMode="numeric"
            aria-label="Kilometraje actual"
            aria-invalid={error !== null}
            aria-describedby="aviso-odometro"
            autoFocus
            value={texto}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setTexto(e.target.value)
              setError(null)
              setPorConfirmar(null)
            }}
          />
          <div id="aviso-odometro" role="alert">
            {error && <p className="text-vencido">{error}</p>}
            {porConfirmar !== null && actual !== null && (
              <p className="text-proximo">
                {formatoKm(porConfirmar)} es menos que los {formatoKm(actual)} guardados. Confirmá solo si estás
                corrigiendo un error.
              </p>
            )}
          </div>
          <div className="flex gap-3">
            <button type="button" className="boton-secundario flex-1" onClick={cerrar} disabled={guardando}>
              Cancelar
            </button>
            <button type="submit" className="boton flex-1" disabled={guardando}>
              {guardando ? 'Guardando…' : porConfirmar !== null ? 'Confirmar' : 'Guardar'}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="text-3xl font-bold tabular-nums">{actual === null ? 'Sin dato' : formatoKm(actual)}</p>
          <button
            type="button"
            className="boton-secundario"
            onClick={() => {
              setTexto(actual === null ? '' : String(actual))
              setEditando(true)
            }}
          >
            <Pencil aria-hidden size={18} />
            Actualizar
          </button>
        </div>
      )}
    </section>
  )
}
