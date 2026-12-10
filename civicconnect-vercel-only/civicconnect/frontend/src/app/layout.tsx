import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'CivicConnect | Citizen Services',
  description: 'A transparent, accountable citizen complaint management platform.'
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
