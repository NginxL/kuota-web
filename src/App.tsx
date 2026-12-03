import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthView } from './components/AuthView';
import { AppShell } from './components/AppShell';
import { supabase } from './lib/supabase';
import { ACCENT_THEMES, loadSavedAccent, saveAccent, type AccentId } from './lib/theme';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [accentId, setAccentId] = useState<AccentId>(() => loadSavedAccent());

  const handleChangeAccent = (id: AccentId) => {
    setAccentId(id);
    saveAccent(id);
    if (supabase && session) {
      supabase.from('profiles').update({ accent_id: id }).eq('id', session.user.id).then(() => {});
    }
  };

  useEffect(() => {
    if (!supabase || !session) return;
    const clean = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (clean === '/signin' || clean === '/register' || clean === '') {
      window.history.replaceState({}, '', '/inicio');
    }
    supabase
      .from('profiles')
      .select('accent_id')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        const dbAccent = data?.accent_id as AccentId | undefined;
        if (dbAccent && dbAccent in ACCENT_THEMES) {
          setAccentId(dbAccent);
          saveAccent(dbAccent);
        }
      });
  }, [session]);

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
      <div className="flex min-h-screen items-center justify-center bg-[#0F1218] text-sm text-[#94A3B8]">
        Cargando Kuota...
      </div>
    );
  }

  if (!session && !demoMode) {
    return (
      <AuthView
        accentId={accentId}
        onChangeAccent={handleChangeAccent}
        onDemoLogin={() => setDemoMode(true)}
      />
    );
  }

  const handleSignOut = async () => {
    if (supabase && session) {
      await supabase.auth.signOut();
    }
    setDemoMode(false);
    window.history.pushState({}, '', '/signin');
  };

  return (
    <AppShell
      userEmail={session?.user.email ?? 'demo@kuota.local'}
      isDemo={demoMode}
      accentId={accentId}
      onChangeAccent={handleChangeAccent}
      onSignOut={handleSignOut}
    />
  );
}
