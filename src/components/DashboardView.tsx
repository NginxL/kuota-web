import { useState } from 'react';
import { Calendar, CheckCircle2, Circle, Edit3, RotateCcw } from 'lucide-react';
import { es } from '../i18n/es';
import {
  calculateExpectedRemainder,
  formatCurrency,
  resolveCardDatesForMonth,
  sortCardsByDueDate,
} from '../lib/calculations';
import type { CardRecord, PaymentDateConfig } from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

export interface DashboardCardTotals {
  card: CardRecord;
  total: number;
  paid: number;
}

interface DashboardViewProps {
  year: number;
  month: number;
  accent: AccentTheme;
  currency: string;
  currencyFormat: string;
  monthlyIncome: number;
  sharedIncome?: number;
  computedPreviousRemainder: number;
  carryOverOverride: number | null;
  onSetCarryOverOverride: (val: number | null) => void;
  cardTotals: DashboardCardTotals[];
  fixedNoCardTotal: number;
  fixedNoCardPaid: number;
  paymentDates: PaymentDateConfig[];
}

export function DashboardView({
  year,
  month,
  accent,
  currency,
  currencyFormat,
  monthlyIncome,
  sharedIncome = 0,
  computedPreviousRemainder,
  carryOverOverride,
  onSetCarryOverOverride,
  cardTotals,
  fixedNoCardTotal,
  fixedNoCardPaid,
  paymentDates,
}: DashboardViewProps) {
  const [editingCarryOver, setEditingCarryOver] = useState(false);
  const [carryOverInput, setCarryOverInput] = useState('');

  const fmt = (v: number) => formatCurrency(v, currency, currencyFormat);

  const effectivePreviousRemainder = carryOverOverride ?? computedPreviousRemainder;
  const totalToPay = cardTotals.reduce((acc, c) => acc + c.total, 0) + fixedNoCardTotal;
  const totalPaid = cardTotals.reduce((acc, c) => acc + c.paid, 0) + fixedNoCardPaid;
  const pendingToPay = totalToPay - totalPaid;
  const availableRemainder = calculateExpectedRemainder(
    monthlyIncome,
    effectivePreviousRemainder,
    totalToPay,
  );

  const sortedCards = sortCardsByDueDate(
    cardTotals.map((ct) => ({ ...ct.card, _total: ct.total, _paid: ct.paid })),
    year,
    month,
  );

  const payDateSummaries = paymentDates.map((pd) => {
    const matching = cardTotals.filter((ct) => pd.cardIds.includes(ct.card.id));
    const total = matching.reduce((acc, ct) => acc + ct.total, 0);
    const pending = matching.reduce((acc, ct) => acc + (ct.total - ct.paid), 0);
    return { pd, total, pending, cardCount: matching.length };
  });

  const handleSaveCarryOver = () => {
    const parsed = Number(carryOverInput);
    if (Number.isFinite(parsed)) {
      onSetCarryOverOverride(parsed);
    }
    setEditingCarryOver(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">{es.dashboard.title}</h1>
        <p className="text-sm text-[#94A3B8]">{es.dashboard.subtitle}</p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.dashboard.kpiIncome}</p>
          <p className="mt-1 text-xl font-semibold text-emerald-400">{fmt(monthlyIncome)}</p>
          {sharedIncome > 0 && (
            <p className="mt-1 text-[11px] text-[#64748B]">
              Incluye {fmt(sharedIncome)} compartido
            </p>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.dashboard.kpiToPay}</p>
          <p className="mt-1 text-xl font-semibold text-white">{fmt(totalToPay)}</p>
          <p className="mt-1 text-xs text-[#64748B]">
            {es.dashboard.kpiPaid}: {fmt(totalPaid)} · {es.dashboard.pendingLabel}: {fmt(pendingToPay)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">{es.dashboard.previousRemainderLabel}</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setCarryOverInput(String(effectivePreviousRemainder));
                  setEditingCarryOver((v) => !v);
                }}
                className="text-xs text-[#94A3B8] hover:text-white"
                title={es.dashboard.overrideCarryOver}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              {carryOverOverride !== null && (
                <button
                  type="button"
                  onClick={() => onSetCarryOverOverride(null)}
                  className="text-xs text-amber-300 hover:text-amber-200"
                  title={es.dashboard.resetCarryOver}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {editingCarryOver ? (
            <div className="mt-2 flex gap-1.5">
              <input
                type="number"
                value={carryOverInput}
                onChange={(e) => setCarryOverInput(e.target.value)}
                className="w-full rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-sm text-white"
              />
              <button
                type="button"
                onClick={handleSaveCarryOver}
                className="rounded px-2.5 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                OK
              </button>
            </div>
          ) : (
            <>
              <p className="mt-1 text-xl font-semibold text-white">{fmt(effectivePreviousRemainder)}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {carryOverOverride !== null
                  ? es.dashboard.previousRemainderOverride
                  : es.dashboard.previousRemainderAuto}
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.dashboard.kpiRemainder}</p>
          <p
            className={`mt-1 text-xl font-semibold ${
              availableRemainder >= 0 ? 'text-white' : 'text-rose-400'
            }`}
          >
            {fmt(availableRemainder)}
          </p>
        </div>
      </div>

      {/* Resumen por fecha de pago + Vencimientos */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#94A3B8]" />
            <h2 className="text-base font-medium text-white">{es.dashboard.payDateSummaryTitle}</h2>
          </div>
          {payDateSummaries.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">{es.dashboard.payDateSummaryEmpty}</p>
          ) : (
            <div className="space-y-2.5">
              {payDateSummaries.map(({ pd, total, pending, cardCount }) => (
                <div
                  key={pd.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      Día {pd.dayOfMonth} {pd.label ? `· ${pd.label}` : ''}
                    </p>
                    <p className="text-xs text-[#64748B]">{cardCount} tarjeta(s) asignada(s)</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white">{fmt(total)}</p>
                    <p className="text-xs text-[#94A3B8]">
                      {es.dashboard.pendingLabel}: {fmt(pending)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-3">
          <h2 className="text-base font-medium text-white">{es.dashboard.dueListTitle}</h2>
          {sortedCards.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">{es.dashboard.noCards}</p>
          ) : (
            <div className="space-y-2">
              {sortedCards.map((c) => {
                const { dueDate } = resolveCardDatesForMonth(c, year, month);
                const isDone = c._total > 0 && c._paid >= c._total;
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-4 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4 text-[#64748B]" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-white">{c.name}</p>
                        <p className="text-xs text-[#64748B]">
                          {es.dashboard.dueDayPrefix} {dueDate.getDate()}/{dueDate.getMonth() + 1}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-white">{fmt(c._total)}</p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {isDone ? es.dashboard.paidLabel : `${es.dashboard.pendingLabel}: ${fmt(c._total - c._paid)}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
