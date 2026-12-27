import { notFound } from 'next/navigation';

// Workbenches for building and testing single pieces. Players never see them; the browser tests open them with LAB=1.
// A handmade request can ask Next for a page without its layout, and so without this guard. That is why the pages are client
// components: all there is to get that way is a list of scripts.
export const dynamic = 'force-dynamic';
export default function Layout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production' && process.env.LAB !== '1') notFound();
  return children;
}
