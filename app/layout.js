import './globals.css';
import Shell from '@/components/Shell';

export const metadata = { title: 'Gastos Familia' };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
