import { useState, type FormEvent } from 'react';
import { Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthViewProps {
  onDemoLogin: () => void;
}

export function AuthView({ onDemoLogin }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!supabase) {
      setError('Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. Podés usar el modo demo.');
      return;
    }

    if (mode === 'signup' && !privacyAccepted) {
      setError('Tenés que aceptar la política de privacidad para crear tu cuenta.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              privacy_accepted: true,
            },
          },
        });
        if (signUpError) throw signUpError;
        setInfo('Cuenta creada. Revisá tu correo si requiere confirmación.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0D12] px-4 py-12 text-zinc-100">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-sm font-bold text-zinc-950">
              K
            </div>
            <span className="text-lg font-semibold tracking-tight">Kuota</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            {mode === 'login' ? 'Iniciá sesión' : 'Creá tu cuenta'}
          </h1>
          <p className="text-sm text-zinc-400">
            Controlá tus tarjetas, cuotas, fechas de pago y horas de trabajo en un solo lugar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-white/10 bg-[#13161F] p-6">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="fullName" className="block text-xs font-medium text-zinc-300">
                Nombre
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-medium text-zinc-300">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@correo.com"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-zinc-300">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'signup' && (
            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-zinc-400">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#0B0D12] accent-zinc-100"
              />
              <span>
                Acepto el tratamiento de mis datos personales bajo estándares ISO 27701 (podés exportarlos o borrarlos cuando quieras).
              </span>
            </label>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {loading ? 'Procesando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
            <ArrowRight className="h-4 w-4" />
          </button>

          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={onDemoLogin}
              className="w-full rounded-lg border border-white/10 bg-transparent px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5"
            >
              Entrar en modo preview (sin Supabase)
            </button>
          )}
        </form>

        <p className="text-center text-xs text-zinc-400">
          {mode === 'login' ? '¿Todavía no tenés cuenta?' : '¿Ya tenés cuenta?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError(null);
              setInfo(null);
            }}
            className="font-medium text-zinc-100 underline underline-offset-4 hover:text-white"
          >
            {mode === 'login' ? 'Registrate' : 'Iniciá sesión'}
          </button>
        </p>
      </div>
    </div>
  );
}
