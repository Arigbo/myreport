import type { Metadata } from 'next';
import { Bricolage_Grotesque, Instrument_Serif } from 'next/font/google';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  title: 'Wrapped · MyReport',
  description: 'Your year in service, wrapped up with a soundtrack.',
};

export default function WrapLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} ${serif.variable}`}>{children}</div>;
}
