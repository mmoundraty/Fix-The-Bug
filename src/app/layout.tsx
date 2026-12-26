import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './themes.css';

const ui = localFont({
  src: '../../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--ff-ui',
});
const code = localFont({
  src: '../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  weight: '100 800',
  variable: '--ff-code',
});
const hud = localFont({
  src: '../../node_modules/@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff2',
  weight: '400',
  variable: '--ff-hud',
});

export const metadata: Metadata = {
  title: 'Fix the Bug',
  description: 'Scrub corrupted code clean, repair broken software by hand, then hire AI agents and build a company that fixes itself.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a0d16',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${code.variable} ${hud.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
