import { useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  LogOut,
  Users,
  Wallet,
} from 'lucide-react';

export type NavSection = 'cards' | 'payments' | 'hours' | 'account';

interface AppShellProps {
  userEmail: string;
  isDemo: boolean;
  onSignOut: () => void;
}

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof CreditCard; nextFeature: string }[] = [
  { id: 'cards', label: 'Tarjetas', icon: CreditCard, nextFeature: 'feat/cards-summary' },
  { id: 'payments', label: 'Pagos 1 y 15', icon: Calendar, nextFeature: 'feat/payment-split' },
  { id: 'hours', label: 'Horas', icon: Clock, nextFeature: 'feat/work-hours' },
  { id: 'account', label: 'Cuenta', icon: Users, nextFeature: 'feat/households-arco' },
];

export function AppShell({ userEmail, isDemo, onSignOut }: AppShellProps) {
  const [section, setSection] = useState<NavSection>('cards');
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12); // 1-12
  const [workspace, setWorkspace] = useState<'personal' | 'joint'>('personal');

  const shiftMonth = (delta: number) => {
    const next = month + delta;
    if (next < 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else if (next > 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth(next);
    }
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === section)!;

  return (
    <div className="flex min-h-screen bg-[#0B0D12] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 flex-col border-r border-white/10 bg-[#10131B] p-4 md:flex">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-100 text-xs font-bold text-zinc-950">
            K
          </div>
          <span className="font-semibold tracking-tight">Kuota</span>
        </div>

        <nav className="mt-6 flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 pt-3">
          <div className="px-2 pb-2">
            <p className="truncate text-xs font-medium text-zinc-300">{userEmail}</p>
            <p className="text-[11px] text-zinc-500">{isDemo ? 'Preview local' : 'Sesión activa'}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-xs text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col pb-16 md:pb-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0B0D12]/80 px-5 py-3.5 backdrop-blur">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mes anterior"
              className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-32 text-center text-sm font-medium">
              {MONTHS[month - 1]} {year}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mes siguiente"
              className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#13161F] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setWorkspace('personal')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  workspace === 'personal' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setWorkspace('joint')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  workspace === 'joint' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Conjunta
              </button>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="Cerrar sesión"
              className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:bg-white/5 hover:text-zinc-100 md:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 p-5 md:p-8">
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#13161F]/60 p-8 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#0B0D12]">
              <Wallet className="h-5 w-5 text-zinc-300" />
            </div>
            <h2 className="text-base font-semibold text-zinc-100">
              {activeNav.label} · {workspace === 'personal' ? 'Espacio Personal' : 'Cuenta Conjunta'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">
              Base de autenticación y navegación lista. Esta vista se implementa en la siguiente rama{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-zinc-200">
                {activeNav.nextFeature}
              </code>
              .
            </p>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 flex border-t border-white/10 bg-[#10131B] md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                active ? 'text-white' : 'text-zinc-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
