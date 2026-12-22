import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter, Instrument_Serif } from 'next/font/google';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
// Wrapped keeps Inter for its body text; the rest of the app uses Instrument Sans.
const body = Inter({ subsets: ['latin'], variable: '--font-wrap-body', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  title: 'Wrapped',
  description: 'Your year in service, wrapped up with a soundtrack.',
};

export default function WrapLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} ${serif.variable} ${body.variable}`} style={{ fontFamily: 'var(--font-wrap-body), system-ui, sans-serif', fontVariantNumeric: 'normal' }}>
      {children}
    </div>
  );
}
