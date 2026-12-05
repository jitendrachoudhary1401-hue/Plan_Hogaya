import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppShell } from '@/components/layout/AppShell';
import { MotionRoot } from '@/components/layout/MotionRoot';
import './globals.css';

export const metadata: Metadata = {
  title: 'Plan_Hogaya — Connected Travel Booking & Disruption Recovery',
  description: 'Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.',
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('plan_hogaya_theme');
    var m = (t === 'light' || t === 'dark') ? t : 'dark';
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(m);
  } catch(e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <AuthProvider>
            <MotionRoot>
              <AppShell>{children}</AppShell>
            </MotionRoot>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
