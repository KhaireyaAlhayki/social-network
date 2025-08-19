import './globals.css';
import { Inter, Poppins } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { WebSocketProvider } from '../lib/useWebSocket';
import FollowWSListener from './FollowWSListener';

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const poppins = Poppins({ 
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-poppins',
  display: 'swap',
});

export const metadata = {
  title: 'Social Network',
  description: 'A next-generation social networking platform built with cutting-edge technology. Connect, share, and grow with friends and communities.',
  keywords: 'social network, social media, community, friends, sharing, modern',
  authors: [{ name: 'Social Team' }],
  creator: 'Social',
  publisher: 'Social',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('http://localhost:3000'),
  openGraph: {
    title: 'Social - Modern Social Network',
    description: 'Connect, share, and grow with friends and communities',
    url: 'http://localhost:3000',
    siteName: 'Social',
    images: [
      {
        url: '/favicon.svg',
        width: 32,
        height: 32,
        alt: 'Social Network',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Network',
    description: 'Connect, share, and grow with friends and communities',
    images: ['/favicon.svg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'your-google-verification-code',
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon.svg', type: 'image/svg+xml' }
    ],
    shortcut: '/favicon.ico',
    apple: '/favicon.svg',
  },
  manifest: '/site.webmanifest',
  other: {
    'msapplication-TileColor': '#0ea5e9',
  },
};

export const viewport = {
  themeColor: '#0ea5e9'
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`} suppressHydrationWarning>
      <body className={`${inter.className} antialiased`} suppressHydrationWarning>
        <WebSocketProvider>
          <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-white to-primary-50/30">
            {children}
          </div>
          <Toaster 
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(0, 0, 0, 0.1)',
                borderRadius: '16px',
                boxShadow: '0 10px 40px rgba(0, 0, 0, 0.1)',
              },
            }}
          />
          <FollowWSListener />
        </WebSocketProvider>
      </body>
    </html>
  );
} 
