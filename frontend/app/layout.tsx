import './globals.css';
import { Inter } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { WebSocketProvider } from '../lib/useWebSocket';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'Social Network',
  description: 'A Facebook-like social network built with Next.js and Go',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <WebSocketProvider>
          {children}
          <Toaster position="top-right" />
        </WebSocketProvider>
      </body>
    </html>
  );
} 
