import localFont from 'next/font/local';
import Shell from '../components/Shell';
import './globals.css';
import './motion.css';

// Czcionki są w repo (app/fonts), żeby budowanie nie zależało od pobierania z Google.
const unb = localFont({
  src: [
    { path: './fonts/Unbounded-600.ttf', weight: '600', style: 'normal' },
    { path: './fonts/Unbounded-700.ttf', weight: '700', style: 'normal' },
    { path: './fonts/Unbounded-800.ttf', weight: '800', style: 'normal' },
  ],
  variable: '--f-unb',
  display: 'swap',
});
const lex = localFont({
  src: [
    { path: './fonts/Lexend-400.ttf', weight: '400', style: 'normal' },
    { path: './fonts/Lexend-500.ttf', weight: '500', style: 'normal' },
    { path: './fonts/Lexend-600.ttf', weight: '600', style: 'normal' },
    { path: './fonts/Lexend-700.ttf', weight: '700', style: 'normal' },
  ],
  variable: '--f-lex',
  display: 'swap',
});
const fast = localFont({
  src: [{ path: './fonts/FasterOne-400.ttf', weight: '400', style: 'normal' }],
  variable: '--f-fast',
  display: 'swap',
});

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
