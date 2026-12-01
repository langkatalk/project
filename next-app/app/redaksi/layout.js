import { Manrope } from 'next/font/google';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-rd',
  display: 'swap',
});

export default function RedaksiLayout({ children }) {
  return <div className={manrope.variable} style={{ minHeight: '100vh' }}>{children}</div>;
}
