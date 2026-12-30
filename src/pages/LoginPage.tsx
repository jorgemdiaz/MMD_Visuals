import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { session, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (!loading && session) {
    return <Navigate to="/admin" replace />;
  }

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast('Introduce tu correo electrónico y contraseña.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        showToast('Credenciales incorrectas. Revisa tu email y contraseña.', 'error');
        setSubmitting(false);
        return;
      }

      showToast('Sesión iniciada en MMD Visuals.', 'success');
      navigate('/admin', { replace: true });
    } catch {
      showToast('Error al conectar con el servidor de autenticación.', 'error');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col items-center justify-center px-page-margin py-gutter-xl">
      <main className="w-full max-w-md flex flex-col gap-section">
        <header className="flex flex-col items-center text-center gap-gutter-md">
          <img
            src="/logo.png"
            alt="MMD Visuals"
            className="h-16 w-auto object-contain select-none"
          />
          <div className="flex flex-col items-center gap-gutter-xs">
            <span className="px-gutter-sm py-0.5 bg-primary-tint text-primary border border-primary-border rounded-sm font-mono text-label-sm uppercase inline-flex items-center gap-1">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Acceso Fotógrafos</span>
            </span>
            <h1 className="font-headline text-display-lg-mobile uppercase text-on-surface">
              Panel de Control
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Inicia sesión para gestionar solicitudes, agenda y pagos de MMD Visuals
            </p>
          </div>
        </header>

        <form
          onSubmit={handleLogin}
          className="bg-surface-card border border-outline rounded-lg p-gutter-xl flex flex-col gap-gutter-lg"
          noValidate
        >
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-sm text-on-surface-subtle uppercase">
              Correo electrónico
            </span>
            <div className="relative flex items-center">
              <Mail
                className="w-4 h-4 absolute left-gutter-md text-on-surface-muted"
                aria-hidden="true"
              />
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fotografo@mmdvisuals.com"
                required
                className="w-full min-h-[44px] pl-10 pr-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
              />
            </div>
          </label>

          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-sm text-on-surface-subtle uppercase">
              Contraseña
            </span>
            <div className="relative flex items-center">
              <KeyRound
                className="w-4 h-4 absolute left-gutter-md text-on-surface-muted"
                aria-hidden="true"
              />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full min-h-[44px] pl-10 pr-12 py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-1 inline-flex items-center justify-center w-10 h-10 rounded text-on-surface-muted hover:text-primary focus:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-gutter-xl py-gutter-md bg-primary text-on-primary rounded-md font-label text-label-lg uppercase inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change hover:bg-cta hover:text-on-cta disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                <span>Entrando...</span>
              </>
            ) : (
              <span>Iniciar sesión</span>
            )}
          </button>
        </form>

        <Link
          to="/"
          className="self-center inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-on-surface-muted hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al inicio</span>
        </Link>
      </main>
    </div>
  );
}
