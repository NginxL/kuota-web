import { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import {
  calculateExpectedRemainder,
  calculateWorkMonthSummary,
  formatARS,
  sortCardsByDueDate,
} from '../lib/calculations';
import { ACCENT_THEMES, type AccentId } from '../lib/theme';
import { CardsView } from './CardsView';
import { KuotaLogo } from './KuotaLogo';

export type NavSection =
  | 'dashboard'
  | 'salary'
  | 'family'
  | 'payments'
  | 'cards'
  | 'analytics'
  | 'settings';

interface AppShellProps {
  userEmail: string;
  isDemo: boolean;
  accentId: AccentId;
  onChangeAccent: (id: AccentId) => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'salary', label: 'Sueldo', icon: Clock },
  { id: 'family', label: 'Family', icon: Users },
  { id: 'payments', label: 'Payments', icon: Calendar },
  { id: 'cards', label: 'Cards', icon: CreditCard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const INITIAL_CARDS = [
  { id: '1', name: 'Alquiler', dueDay: 1, totalAmount: 583600, paidAmount: 583600 },
  { id: '2', name: 'bna master', dueDay: 5, totalAmount: 132885.26, paidAmount: 132885.26 },
  { id: '3', name: 'bna visa', dueDay: 5, totalAmount: 131790.04, paidAmount: 131790.04 },
  { id: '4', name: 'carrefour', dueDay: 5, totalAmount: 89384.25, paidAmount: 0 },
  { id: '5', name: 'mama', dueDay: 10, totalAmount: 109027.69, paidAmount: 0 },
  { id: '6', name: 'mp vale', dueDay: 10, totalAmount: 4459.04, paidAmount: 4459.04 },
  { id: '7', name: 'mp', dueDay: 17, totalAmount: 268822.81, paidAmount: 0 },
];

const INITIAL_ALLOCATIONS = [
  { id: 'a1', cardName: 'Alquiler', payDay: 1, amount: 583600, isPaid: true },
  { id: 'a2', cardName: 'bna master', payDay: 1, amount: 132885.26, isPaid: true },
  { id: 'a3', cardName: 'carrefour (1/2)', payDay: 1, amount: 44692.12, isPaid: false },
  { id: 'a4', cardName: 'carrefour (2/2)', payDay: 15, amount: 44692.13, isPaid: false },
  { id: 'a5', cardName: 'mp', payDay: 15, amount: 268822.81, isPaid: false },
];

const INITIAL_WORK_DAYS = [
  { day: 2, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 3, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 4, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 5, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 6, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 9, inTime: '08:00', outTime: '17:00', hours: 9 },
  { day: 16, inTime: '07:00', outTime: '17:00', hours: 10 },
  { day: 17, inTime: '07:00', outTime: '17:00', hours: 10 },
];

export function AppShell({
  userEmail,
  isDemo,
  accentId,
  onChangeAccent,
  onSignOut,
}: AppShellProps) {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [payDay1, setPayDay1] = useState(1);
  const [payDay2, setPayDay2] = useState(15);
  const [hourlyRate, setHourlyRate] = useState(7500);
  const [monotributo, setMonotributo] = useState(75099.08);
  const [workDays, setWorkDays] = useState(INITIAL_WORK_DAYS);
  const [allocations, setAllocations] = useState(INITIAL_ALLOCATIONS);

  const accent = ACCENT_THEMES[accentId];
  const userInitial = (userEmail[0] ?? 'K').toUpperCase();

  const sortedCards = useMemo(() => sortCardsByDueDate(INITIAL_CARDS), []);
  const totalExpenses = useMemo(
    () => INITIAL_CARDS.reduce((sum, c) => sum + c.totalAmount, 0),
    [],
  );
  const totalRemaining = useMemo(
    () => INITIAL_CARDS.reduce((sum, c) => sum + (c.totalAmount - c.paidAmount), 0),
    [],
  );

  const workSummary = useMemo(
    () =>
      calculateWorkMonthSummary(
        workDays.map((d) => ({ dayOfMonth: d.day, hoursWorked: d.hours })),
        {
          hourlyRate,
          monotributoAmount: monotributo,
          monotributoQuincena: 1,
          q1Extras: 0,
          q2Extras: 0,
        },
      ),
    [workDays, hourlyRate, monotributo],
  );

  const expectedRemainder = calculateExpectedRemainder(
    workSummary.monthTotal,
    350000,
    totalExpenses,
  );

  const toggleAllocation = (id: string) => {
    setAllocations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, isPaid: !a.isPaid } : a)),
    );
  };

  const updateDayHours = (day: number, hours: number) => {
    setWorkDays((prev) =>
      prev.map((d) => (d.day === day ? { ...d, hours: Math.max(0, Math.min(24, hours)) } : d)),
    );
  };

  return (
    <div className="flex min-h-screen bg-[#0F1218] text-[#F1F5F9]">
      {/* Dark Mode Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-[#232938] bg-[#141821] p-4 md:flex">
        <div className="flex items-center gap-3 px-2 py-2">
          <KuotaLogo size={32} hueRotate={accent.logoHueRotate} />
          <span className="text-base font-bold tracking-tight text-[#F1F5F9]">Kuota</span>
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
                style={active ? { backgroundColor: `${accent.hex}20`, color: accent.hex } : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? '' : 'text-[#94A3B8] hover:bg-[#1B212E] hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile + Accent Picker + Log Out */}
        <div className="space-y-3 border-t border-[#232938] pt-3">
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-[#64748B]">Color de acento</span>
            <div className="flex items-center gap-1.5">
              {Object.values(ACCENT_THEMES).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={`Acento ${t.label}`}
                  onClick={() => onChangeAccent(t.id)}
                  className={`h-3 w-3 rounded-full transition ${
                    accentId === t.id ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141821]' : 'opacity-55 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: t.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[#191E29] px-2.5 py-2">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#0B1215]"
              style={{ backgroundColor: accent.hex }}
            >
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F1F5F9]">{userEmail}</p>
              <p className="text-[11px] text-[#94A3B8]">{isDemo ? 'Preview local' : 'Cuenta activa'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#94A3B8] transition hover:bg-[#1B212E] hover:text-[#F1F5F9]"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col pb-16 md:pb-0">
        <header className="flex items-center justify-between border-b border-[#232938] bg-[#141821]/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <KuotaLogo size={28} hueRotate={accent.logoHueRotate} />
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-[#F1F5F9]">
              {NAV_ITEMS.find((i) => i.id === section)?.label}
            </h1>
          </div>
          <span className="rounded-full border border-[#2A3142] bg-[#191E29] px-3 py-1 text-xs text-[#94A3B8]">
            Diciembre 2026
          </span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-6">
          {section === 'dashboard' && (
            <>
              {/* KPI Row: Dark Cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4">
                  <p className="text-xs text-[#94A3B8]">Total Gastos del Mes</p>
                  <p className="mt-1.5 text-2xl font-bold text-[#F1F5F9]">{formatARS(totalExpenses)}</p>
                </div>
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4">
                  <p className="text-xs text-[#94A3B8]">Restante por Pagar</p>
                  <p className="mt-1.5 text-2xl font-bold text-amber-400">{formatARS(totalRemaining)}</p>
                </div>
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4">
                  <p className="text-xs text-[#94A3B8]">Sueldo Calculado (Horas)</p>
                  <p className="mt-1.5 text-2xl font-bold" style={{ color: accent.hex }}>
                    {formatARS(workSummary.monthTotal)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Q1: {workSummary.q1Hours}h · Q2: {workSummary.q2Hours}h
                  </p>
                </div>
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4">
                  <p className="text-xs text-[#94A3B8]">Resto Esperado (+ M/P)</p>
                  <p className="mt-1.5 text-2xl font-bold text-[#F1F5F9]">{formatARS(expectedRemainder)}</p>
                </div>
              </div>

              {/* Payment Dates Summary (1ro and 15) + Cards Due Order */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#262D3D] bg-[#191E29] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F1F5F9]">Resumen de Pagos (Día {payDay1} y Día {payDay2})</h2>
                      <p className="text-xs text-[#94A3B8]">División de pagos según fechas de cobro</p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {[payDay1, payDay2].map((day) => {
                      const items = allocations.filter((a) => a.payDay === day);
                      const sum = items.reduce((s, i) => s + i.amount, 0);
                      return (
                        <div key={day} className="rounded-xl border border-[#2A3142] bg-[#131720] p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between border-b border-[#232938] pb-2">
                            <span className="text-xs font-semibold text-[#CBD5E1]">Cobro día {day}</span>
                            <span className="text-xs font-bold" style={{ color: accent.hex }}>
                              {formatARS(sum)}
                            </span>
                          </div>
                          <ul className="space-y-2">
                            {items.map((item) => (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => toggleAllocation(item.id)}
                                  className="flex w-full items-center justify-between text-left text-xs"
                                >
                                  <span className="flex items-center gap-2">
                                    {item.isPaid ? (
                                      <CheckCircle2 className="h-3.5 w-3.5" style={{ color: accent.hex }} />
                                    ) : (
                                      <Circle className="h-3.5 w-3.5 text-[#64748B]" />
                                    )}
                                    <span className={item.isPaid ? 'line-through text-[#64748B]' : 'text-[#E2E8F0]'}>
                                      {item.cardName}
                                    </span>
                                  </span>
                                  <span className="font-mono text-[#94A3B8]">{formatARS(item.amount)}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#262D3D] bg-[#191E29] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#F1F5F9]">Vencimientos de Tarjetas</h2>
                    <span className="text-xs text-[#94A3B8]">Ordenadas por día</span>
                  </div>
                  <div className="divide-y divide-[#232938]">
                    {sortedCards.map((c) => {
                      const rem = c.totalAmount - c.paidAmount;
                      return (
                        <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div className="flex items-center gap-2.5">
                            <span className="rounded bg-[#131720] px-2 py-0.5 font-mono text-[#94A3B8]">
                              Día {c.dueDay}
                            </span>
                            <span className="font-medium text-[#F1F5F9]">{c.name}</span>
                          </div>
                          <span className={rem > 0 ? 'font-semibold text-amber-400' : 'text-emerald-400'}>
                            {rem > 0 ? formatARS(rem) : 'Pagado'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'salary' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4 space-y-2">
                  <label className="block text-xs text-[#94A3B8]">Precio por hora</label>
                  <input
                    type="number"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-[#2E3648] bg-[#11151D] px-3 py-1.5 text-sm font-semibold text-[#F1F5F9]"
                  />
                </div>
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4 space-y-2">
                  <label className="block text-xs text-[#94A3B8]">Monotributo</label>
                  <input
                    type="number"
                    value={monotributo}
                    onChange={(e) => setMonotributo(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-[#2E3648] bg-[#11151D] px-3 py-1.5 text-sm font-semibold text-[#F1F5F9]"
                  />
                </div>
                <div className="rounded-xl border border-[#262D3D] bg-[#191E29] p-4">
                  <p className="text-xs text-[#94A3B8]">A Facturar Q1 (+ Monotributo)</p>
                  <p className="mt-2 text-xl font-bold" style={{ color: accent.hex }}>
                    {formatARS(workSummary.q1ToInvoice)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#262D3D] bg-[#191E29] p-5">
                <h2 className="mb-3 text-sm font-semibold text-[#F1F5F9]">Horas por día</h2>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {workDays.map((d) => (
                    <div
                      key={d.day}
                      className="flex items-center justify-between rounded-xl border border-[#2A3142] bg-[#131720] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#F1F5F9]">Día {d.day}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {d.inTime} – {d.outTime}
                        </p>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={d.hours}
                        onChange={(e) => updateDayHours(d.day, Number(e.target.value) || 0)}
                        className="w-16 rounded-lg border border-[#2E3648] bg-[#11151D] px-2 py-1 text-center text-sm font-semibold text-[#F1F5F9]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div className="max-w-lg space-y-5 rounded-2xl border border-[#262D3D] bg-[#191E29] p-6">
              <div>
                <h2 className="text-sm font-semibold text-[#F1F5F9]">Fechas de cobro por defecto</h2>
                <p className="text-xs text-[#94A3B8]">Se usan en el resumen del Dashboard y en Payments.</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-[#CBD5E1]">
                    <span>Primer cobro (día)</span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={payDay1}
                      onChange={(e) => setPayDay1(Number(e.target.value) || 1)}
                      className="w-full rounded-lg border border-[#2E3648] bg-[#11151D] px-3 py-2 text-sm text-[#F1F5F9]"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-[#CBD5E1]">
                    <span>Segundo cobro (día)</span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={payDay2}
                      onChange={(e) => setPayDay2(Number(e.target.value) || 15)}
                      className="w-full rounded-lg border border-[#2E3648] bg-[#11151D] px-3 py-2 text-sm text-[#F1F5F9]"
                    />
                  </label>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[#F1F5F9]">Color de acento</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.values(ACCENT_THEMES).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeAccent(t.id)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        accentId === t.id
                          ? 'border-white/40 bg-[#232938] text-[#F1F5F9]'
                          : 'border-[#2E3648] bg-[#11151D] text-[#94A3B8]'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.hex }} />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'cards' && (
            <CardsView year={2026} month={12} isDemo={isDemo} accent={accent} />
          )}

          {(section === 'family' || section === 'payments' || section === 'analytics') && (
            <div className="rounded-2xl border border-[#262D3D] bg-[#191E29] p-8 text-center">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                {NAV_ITEMS.find((i) => i.id === section)?.label}
              </h2>
              <p className="mt-1.5 text-sm text-[#94A3B8]">
                {section === 'family'
                  ? 'Acá vas a agregar cuentas a la caja común de la casa.'
                  : 'Esta sección se implementa en su propia rama feat/ luego de aprobar esta vista.'}
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 flex border-t border-[#232938] bg-[#141821] md:hidden">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              style={active ? { color: accent.hex } : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium ${
                active ? '' : 'text-[#94A3B8]'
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
