const LADO_MAXIMO = 1800
const CALIDAD = 0.8

/**
 * Achica una foto antes de subirla. Los PDF pasan sin cambios. Si el navegador no
 * puede leer el formato (HEIC en Android) o no se gana nada, devuelve el original.
 */
export async function comprimirFactura(archivo: File): Promise<File> {
  if (!archivo.type.startsWith('image/')) return archivo

  let mapa: ImageBitmap
  try {
    mapa = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    return archivo
  }

  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(mapa.width, mapa.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(mapa.width * escala)
    lienzo.height = Math.round(mapa.height * escala)
    const contexto = lienzo.getContext('2d')
    if (!contexto) return archivo
    // Fondo blanco: JPEG no tiene transparencia y un PNG quedaría negro.
    contexto.fillStyle = '#ffffff'
    contexto.fillRect(0, 0, lienzo.width, lienzo.height)
    contexto.drawImage(mapa, 0, 0, lienzo.width, lienzo.height)
    const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', CALIDAD))
    if (!blob || blob.size >= archivo.size) return archivo
    const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'factura'
    return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' })
  } finally {
    mapa.close()
  }
}
