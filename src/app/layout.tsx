import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'CollabCanvas — Make room for better ideas.',
  description: 'An infinite canvas for thinking, creating and collaborating together.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
