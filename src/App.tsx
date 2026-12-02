import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthView } from './components/AuthView';
import { AppShell } from './components/AppShell';
import { supabase } from './lib/supabase';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D12] text-sm text-zinc-400">
        Cargando Kuota...
      </div>
    );
  }

  if (!session && !demoMode) {
    return <AuthView onDemoLogin={() => setDemoMode(true)} />;
  }

  const handleSignOut = async () => {
    if (supabase && session) {
      await supabase.auth.signOut();
    }
    setDemoMode(false);
  };

  return (
    <AppShell
      userEmail={session?.user.email ?? 'preview@kuota.local'}
      isDemo={demoMode}
      onSignOut={handleSignOut}
    />
  );
}
