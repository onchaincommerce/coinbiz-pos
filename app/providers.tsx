'use client';

import { ReactNode } from 'react';
import { CDPHooksProvider } from '@coinbase/cdp-hooks';

export function Providers({ children }: { children: ReactNode }) {
  const projectId = process.env.NEXT_PUBLIC_CDP_PROJECT_ID;

  if (!projectId) {
    console.error('NEXT_PUBLIC_CDP_PROJECT_ID not configured - CDP features will not work');
    // Return children without provider if no project ID
    return <>{children}</>;
  }

  return (
    <CDPHooksProvider config={{ projectId }}>
      {children}
    </CDPHooksProvider>
  );
}



