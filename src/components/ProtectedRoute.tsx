import React from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col items-center justify-center gap-gutter-md">
        <img
          src="/logo.png"
          alt="MMD Visuals"
          className="h-14 w-auto object-contain select-none opacity-80"
        />
        <div className="flex items-center gap-gutter-sm text-on-surface-muted font-body text-body-md">
          <Loader2 className="w-5 h-5 text-primary animate-spin" aria-hidden="true" />
          <span>Verificando sesión...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
