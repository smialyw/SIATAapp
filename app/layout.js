import { Unbounded, Lexend, Faster_One } from 'next/font/google';
import Shell from '../components/Shell';
import './globals.css';

const unb = Unbounded({ subsets: ['latin', 'latin-ext'], weight: ['600', '700', '800'], variable: '--f-unb' });
const lex = Lexend({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700'], variable: '--f-lex' });
const fast = Faster_One({ subsets: ['latin'], weight: '400', variable: '--f-fast' });

export const metadata = { title: 'SIATA — zapisy na treningi' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="pl" data-theme="dark" className={`${unb.variable} ${lex.variable} ${fast.variable}`}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
