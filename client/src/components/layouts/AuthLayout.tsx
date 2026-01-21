// client/src/components/layouts/AuthLayout.tsx
// Layout for authentication pages (login, register, etc.)

import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary">Foundry</h1>
          <p className="text-muted-foreground mt-2">Data Processing Platform</p>
        </div>
        <Card className="p-6">
          {children}
        </Card>
      </div>
    </div>
  );
}
