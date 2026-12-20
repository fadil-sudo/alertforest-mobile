import type { Metadata } from 'next';
import React from 'react';
export const metadata: Metadata = { title: 'AlertForest Admin', description: 'Dashboard admin tim AlertForest' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body style={{ margin: 0, fontFamily: 'system-ui, sans-serif' }}>{children}</body></html>;
}
