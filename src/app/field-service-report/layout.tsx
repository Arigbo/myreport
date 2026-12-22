import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Field service report' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
