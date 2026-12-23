'use client'

import { useRef, useState } from 'react'
import { useDatos } from './ProveedorDatos'
import { formatoFecha, formatoKm } from '@/lib/formato'
import { armarPanel } from '@/lib/panel'
import { hoyEnCostaRica } from '@/lib/vencimientos'

const CHICA = '/iconos/frontier-sin-fondo.webp'
const GRANDE = '/iconos/frontier-sin-fondo-grande.webp'

/** El carro del encabezado. Al tocarlo crece hasta el centro; los estilos están en globals.css. */
export function CarroInteractivo() {
  const { datos } = useDatos()
  const { marca, modelo, odometro_actual } = datos.vehiculo
  const { siguiente } = armarPanel(datos, hoyEnCostaRica())
  const [foto, setFoto] = useState(CHICA)
  const origen = useRef<HTMLSpanElement>(null)
  const destino = useRef<HTMLSpanElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const ultimoCierre = useRef(0)

  // La foto grande se pide al tocar. Mientras llega, o si falla, se ve la chica.
  function cargarGrande() {
    if (foto === GRANDE) return
    const imagen = new Image()
    imagen.src = GRANDE
    imagen.decode().then(
      () => setFoto(GRANDE),
      () => {},
    )
  }

  /** Ubica el carro grande justo encima del chico: de ahí sale y ahí vuelve. */
  function medir() {
    if (!origen.current || !destino.current) return
    const o = origen.current.getBoundingClientRect()
    const d = destino.current.getBoundingClientRect()
    const { style } = destino.current
    style.setProperty('--dx', `${o.left + o.width / 2 - d.left - d.width / 2}px`)
    style.setProperty('--dy', `${o.top + o.height / 2 - d.top - d.height / 2}px`)
    style.setProperty('--escala', String(o.width / d.width))
  }

  function abrir() {
    const d = dialogo.current
    if (!d) return
    cargarGrande()
    if (!d.open) {
      d.showModal()
      medir()
      // Fija la posición inicial antes de abrir; sin esto no hay transición.
      void d.offsetWidth
    }
    delete d.dataset.cerrando
    d.dataset.abierto = ''
  }

  async function cerrar() {
    const d = dialogo.current
    if (!d) return
    const cierre = ++ultimoCierre.current
    medir()
    d.dataset.cerrando = ''
    delete d.dataset.abierto
    await Promise.allSettled(d.getAnimations({ subtree: true }).map((a) => a.finished))
    // Si lo volvieron a tocar durante el regreso, ya no corresponde cerrarlo.
    if (cierre === ultimoCierre.current && !('abierto' in d.dataset)) d.close()
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Ver ${marca} ${modelo} en grande`}
        className="carro-boton grid min-h-12 w-[4.5rem] shrink-0 cursor-pointer place-items-center rounded-lg min-[390px]:w-[5.5rem]"
        onPointerDown={cargarGrande}
        onClick={abrir}
      >
        <span ref={origen} className="carro">
          <img src={CHICA} alt="" width={288} height={143} />
        </span>
      </button>

      <dialog
        ref={dialogo}
        aria-label={`${marca} ${modelo}`}
        className="carro-dialogo"
        onClick={() => {
          const d = dialogo.current
          if (d && 'abierto' in d.dataset) void cerrar()
          else abrir()
        }}
        onCancel={(e) => {
          e.preventDefault()
          void cerrar()
        }}
        onClose={() => {
          delete dialogo.current?.dataset.abierto
          delete dialogo.current?.dataset.cerrando
        }}
      >
        <div className="carro-escena">
          <button type="button" aria-label="Cerrar" className="carro-cerrar">
            <span ref={destino} className="carro-viaje">
              <span className="carro">
                <img src={foto} alt="" width={1040} height={516} />
                <span aria-hidden className="faro faro-izquierdo" />
                <span aria-hidden className="faro faro-derecho" />
              </span>
            </span>
          </button>
          <div className="carro-datos">
            <p className="text-xl font-semibold">
              {marca} {modelo}
            </p>
            {odometro_actual !== null && (
              <p className="mt-1 text-3xl font-bold tabular-nums">{formatoKm(odometro_actual)}</p>
            )}
            {siguiente && (
              <>
                <p className="mt-4 text-sm text-white/70">Próximo servicio</p>
                <p className="font-semibold">
                  {siguiente.vencido ? 'Tocaba a los' : 'A los'} {formatoKm(siguiente.km)} o el{' '}
                  {formatoFecha(siguiente.fecha)}
                </p>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
