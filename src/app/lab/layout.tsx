import { notFound } from 'next/navigation';

// Workbenches for building and testing single pieces. Players never see them; the browser tests open them with LAB=1.
export const dynamic = 'force-dynamic';
export default function Layout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production' && process.env.LAB !== '1') notFound();
  return children;
}
