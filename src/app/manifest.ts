import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FrontierCare CR',
    short_name: 'FrontierCare',
    description: 'Control de mantenimiento de la Nissan Frontier',
    lang: 'es-CR',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f151b',
    theme_color: '#0f151b',
    icons: [
      { src: '/iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/iconos/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
