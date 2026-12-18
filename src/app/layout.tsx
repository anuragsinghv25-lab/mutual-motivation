import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/nunito';
import '@fontsource-variable/space-grotesk';
import { Providers } from './providers';
import './globals.css';


export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://damn-motivation.vercel.app'),
  title: 'tiny steps',
  description: 'Goals, focus and tiny daily wins — with a companion.',
  openGraph: {
    title: 'tiny steps — better, together',
    description: 'Goals, focus and tiny daily wins — with a companion. Free beta for 30 people.',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Momo the fox and Mimi the bunny high-fiving' }],
    type: 'website',
  },
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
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
