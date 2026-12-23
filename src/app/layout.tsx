import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { RegistrarServiceWorker } from '@/componentes/RegistrarServiceWorker'
import './globals.css'

export const metadata: Metadata = {
  title: 'FrontierCare CR',
  description: 'Control de mantenimiento de la Nissan Frontier',
  appleWebApp: { capable: true, title: 'FrontierCare', statusBarStyle: 'default' },
  icons: { icon: '/iconos/icono-192.png', apple: '/iconos/icono-180.png' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f5f7' },
    { media: '(prefers-color-scheme: dark)', color: '#0f151b' },
  ],
}

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CR">
      <body className="min-h-dvh antialiased">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  )
}
