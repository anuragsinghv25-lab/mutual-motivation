import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/nunito';
import '@fontsource-variable/space-grotesk';
import { Providers } from './providers';
import './globals.css';


export const metadata: Metadata = {
  title: 'tiny steps',
  description: 'Discipline and motivation, together.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'tiny steps', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#FDF7F4',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
