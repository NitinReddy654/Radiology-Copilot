import type { Metadata } from 'next';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Radiology Copilot',
  description: 'Research workflow for chest X-ray review and AI-assisted reporting',
  keywords: ['radiology', 'AI', 'chest x-ray', 'medical imaging', 'research'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
