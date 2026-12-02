import { useMemo, useState } from 'react';
import { Calendar, CreditCard, Clock, Users, ShieldCheck, Plus } from 'lucide-react';
import {
  calculateExpectedRemainder,
  calculateWorkMonthSummary,
  formatARS,
  sortCardsByDueDate,
} from './lib/calculations';
import { isSupabaseConfigured } from './lib/supabase';

interface DemoCard {
  id: string;
  name: string;
  dueDay: number;
  totalAmount: number;
  paidAmount: number;
  color: string;
}

interface DemoAllocation {
  id: string;
  cardName: string;
  payDay: number;
  amount: number;
  isPaid: boolean;
}

const INITIAL_CARDS: DemoCard[] = [
  { id: '1', name: 'Alquiler', dueDay: 1, totalAmount: 583600, paidAmount: 583600, color: '#0EA5E9' },
  { id: '2', name: 'bna master', dueDay: 5, totalAmount: 132885.26, paidAmount: 132885.26, color: '#EF4444' },
  { id: '3', name: 'bna visa', dueDay: 5, totalAmount: 131790.04, paidAmount: 131790.04, color: '#3B82F6' },
  { id: '4', name: 'carrefour', dueDay: 5, totalAmount: 89384.25, paidAmount: 0, color: '#10B981' },
  { id: '5', name: 'mama', dueDay: 10, totalAmount: 109027.69, paidAmount: 0, color: '#EC4899' },
  { id: '6', name: 'mp vale', dueDay: 10, totalAmount: 4459.04, paidAmount: 4459.04, color: '#8B5CF6' },
  { id: '7', name: 'mp', dueDay: 17, totalAmount: 268822.81, paidAmount: 0, color: '#06B6D4' },
];

export default function App() {
  const [tab, setTab] = useState<'gastos' | 'pagos' | 'horas'>('gastos');
  const [payDay1, setPayDay1] = useState(1);
  const [payDay2, setPayDay2] = useState(15);
  const [accountMode, setAccountMode] = useState<'personal' | 'conjunta'>('personal');
  const [cards] = useState<DemoCard[]>(INITIAL_CARDS);
  const [allocations, setAllocations] = useState<DemoAllocation[]>([
    { id: 'a1', cardName: 'Alquiler', payDay: 1, amount: 583600, isPaid: true },
    { id: 'a2', cardName: 'bna master', payDay: 1, amount: 132885.26, isPaid: true },
    { id: 'a3', cardName: 'carrefour', payDay: 1, amount: 44692.12, isPaid: false },
    { id: 'a4', cardName: 'carrefour', payDay: 15, amount: 44692.13, isPaid: false },
    { id: 'a5', cardName: 'mp', payDay: 15, amount: 268822.81, isPaid: false },
  ]);

  const sortedCards = useMemo(() => sortCardsByDueDate(cards), [cards]);
  const totalExpenses = useMemo(() => cards.reduce((acc, c) => acc + c.totalAmount, 0), [cards]);
  const totalRemaining = useMemo(
    () => cards.reduce((acc, c) => acc + (c.totalAmount - c.paidAmount), 0),
    [cards],
  );

  const workSummary = useMemo(
    () =>
      calculateWorkMonthSummary(
        [
          { dayOfMonth: 1, hoursWorked: 89 },
          { dayOfMonth: 16, hoursWorked: 101 },
        ],
        {
          hourlyRate: 7500,
          monotributoAmount: 75099.08,
          monotributoQuincena: 1,
          q1Extras: 0,
          q2Extras: 0,
        },
      ),
    [],
  );

  const expectedRemainder = calculateExpectedRemainder(1235000, 350000, totalExpenses);

  const toggleAllocation = (id: string) => {
    setAllocations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, isPaid: !a.isPaid } : a)),
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Kuota</h1>
            <p className="text-xs text-slate-400">
              {isSupabaseConfigured ? 'Conectado a Supabase' : 'Modo Preview Local (configurar .env para Supabase)'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAccountMode((m) => (m === 'personal' ? 'conjunta' : 'personal'))}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
            >
              <Users className="h-4 w-4 text-cyan-400" />
              Cuenta: {accountMode === 'personal' ? 'Personal' : 'Conjunta (Hogar)'}
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              ISO 27001 / RLS
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Total del Mes</p>
            <p className="mt-1 text-2xl font-semibold">{formatARS(totalExpenses)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Restante por Pagar</p>
            <p className="mt-1 text-2xl font-semibold text-amber-400">{formatARS(totalRemaining)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Sueldo Calculado (Horas)</p>
            <p className="mt-1 text-2xl font-semibold text-cyan-400">{formatARS(workSummary.monthTotal)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Resto Esperado</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-400">{formatARS(expectedRemainder)}</p>
          </div>
        </section>

        <nav className="flex gap-2 border-b border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setTab('gastos')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'gastos' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            Tarjetas (por Vencimiento)
          </button>
          <button
            type="button"
            onClick={() => setTab('pagos')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'pagos' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Plan de Pagos ({payDay1} y {payDay2})
          </button>
          <button
            type="button"
            onClick={() => setTab('horas')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'horas' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            Horas Laburo
          </button>
        </nav>

        {tab === 'gastos' && (
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Tarjetas ordenadas por fecha de vencimiento</h2>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Nuevo Gasto / Cuota
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Vencimiento</th>
                    <th className="py-2 pr-4">Tarjeta / Medio</th>
                    <th className="py-2 pr-4 text-right">Total</th>
                    <th className="py-2 pr-4 text-right">Pagado</th>
                    <th className="py-2 text-right">Restante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sortedCards.map((card) => {
                    const remaining = card.totalAmount - card.paidAmount;
                    return (
                      <tr key={card.id} className="hover:bg-slate-800/40">
                        <td className="py-3 pr-4 font-mono text-xs text-slate-300">Día {card.dueDay}</td>
                        <td className="py-3 pr-4 font-medium">
                          <span
                            className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: card.color }}
                          />
                          {card.name}
                        </td>
                        <td className="py-3 pr-4 text-right">{formatARS(card.totalAmount)}</td>
                        <td className="py-3 pr-4 text-right text-emerald-400">{formatARS(card.paidAmount)}</td>
                        <td className="py-3 text-right font-semibold text-amber-400">{formatARS(remaining)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'pagos' && (
          <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">División de pagos por fecha de cobro</h2>
                <p className="text-xs text-slate-400">
                  Configurá tus días de cobro y dividí cuánto pagar de cada tarjeta en cada fecha.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  Cobro 1:
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={payDay1}
                    onChange={(e) => setPayDay1(Number(e.target.value) || 1)}
                    className="w-16 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-center"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  Cobro 2:
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={payDay2}
                    onChange={(e) => setPayDay2(Number(e.target.value) || 15)}
                    className="w-16 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-center"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {[payDay1, payDay2].map((day) => {
                const dayItems = allocations.filter((a) => a.payDay === day);
                const dayTotal = dayItems.reduce((s, a) => s + a.amount, 0);
                return (
                  <div key={day} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-semibold">A pagar el día {day}</h3>
                      <span className="text-sm font-semibold text-cyan-400">{formatARS(dayTotal)}</span>
                    </div>
                    <ul className="space-y-2 text-sm">
                      {dayItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between rounded border border-slate-800 bg-slate-900 px-3 py-2"
                        >
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={item.isPaid}
                              onChange={() => toggleAllocation(item.id)}
                              className="h-4 w-4 rounded accent-emerald-500"
                            />
                            <span className={item.isPaid ? 'line-through text-slate-500' : ''}>
                              {item.cardName}
                            </span>
                          </label>
                          <span className="font-mono text-xs">{formatARS(item.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {tab === 'horas' && (
          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="text-base font-semibold">Quincena 1 (Días 1–15)</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Horas trabajadas</dt>
                  <dd className="font-mono">{workSummary.q1Hours} hs</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Pago</dt>
                  <dd>{formatARS(workSummary.q1Pay)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-cyan-400">
                  <dt>A Facturar (+ Monotributo)</dt>
                  <dd>{formatARS(workSummary.q1ToInvoice)}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="text-base font-semibold">Quincena 2 (Días 16–fin)</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Horas trabajadas</dt>
                  <dd className="font-mono">{workSummary.q2Hours} hs</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Pago</dt>
                  <dd>{formatARS(workSummary.q2Pay)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-emerald-400">
                  <dt>Total Mes</dt>
                  <dd>{formatARS(workSummary.monthTotal)}</dd>
                </div>
              </dl>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
