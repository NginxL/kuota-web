import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, Edit3, Plus, RefreshCw, TrendingUp } from 'lucide-react';
import { es } from '../i18n/es';
import {
  estimateIndexedAdjustment,
  formatCurrency,
  resolveCardDatesForMonth,
  resolveFixedExpenseValue,
  sortCardsByDueDate,
} from '../lib/calculations';
import type {
  CardRecord,
  ExpenseInstallmentRecord,
  ExpenseKind,
  ExpensePlanRecord,
  FixedExpenseCardOverrideRecord,
  FixedExpenseValueRecord,
  IndexRateRecord,
  IndexType,
  PaymentSpaceRecord,
} from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface PaymentsViewProps {
  year: number;
  month: number;
  accent: AccentTheme;
  currency: string;
  currencyFormat: string;
  spaces: PaymentSpaceRecord[];
  cards: CardRecord[];
  plans: ExpensePlanRecord[];
  installments: ExpenseInstallmentRecord[];
  fixedValues: FixedExpenseValueRecord[];
  fixedCardOverrides: FixedExpenseCardOverrideRecord[];
  indexRates: IndexRateRecord[];
  onToggleInstallmentPaid: (installmentId: string) => void;
  onToggleCardPaid: (cardId: string | null, markPaid: boolean) => void;
  onCreateExpense: (input: {
    description: string;
    kind: ExpenseKind;
    paymentMethodId: string | null;
    spaceId: string | null;
    amount: number;
    totalInstallments: number;
    startInstallment: number;
    indexType: IndexType;
    indexPeriodMonths: number | null;
  }) => void;
  onUpdateFixedValue: (planId: string, amount: number, source: 'manual' | 'indexed') => void;
  onSetFixedCardOverride: (planId: string, cardId: string | null) => void;
  onSyncIndices: () => Promise<string>;
}

interface UnifiedPaymentRow {
  installmentId: string;
  plan: ExpensePlanRecord;
  effectiveCardId: string | null;
  installmentNumber: number;
  amount: number;
  estimatedAmount: number | null;
  valueSource: 'manual' | 'estimated' | 'indexed';
  isPaid: boolean;
}

export function PaymentsView({
  year,
  month,
  accent,
  currency,
  currencyFormat,
  spaces,
  cards,
  plans,
  installments,
  fixedValues,
  fixedCardOverrides,
  indexRates,
  onToggleInstallmentPaid,
  onToggleCardPaid,
  onCreateExpense,
  onUpdateFixedValue,
  onSetFixedCardOverride,
  onSyncIndices,
}: PaymentsViewProps) {
  const [kindFilter, setKindFilter] = useState<'all' | ExpenseKind>('all');
  const [spaceFilter, setSpaceFilter] = useState<'all' | 'personal' | string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [editingFixedPlan, setEditingFixedPlan] = useState<UnifiedPaymentRow | null>(null);
  const [fixedAmountInput, setFixedAmountInput] = useState('');

  // Form state for new expense
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState<ExpenseKind>('installments');
  const [cardId, setCardId] = useState<string>(cards[0]?.id ?? '');
  const [formSpaceId, setFormSpaceId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [totalInst, setTotalInst] = useState('3');
  const [startInst, setStartInst] = useState('1');
  const [indexType, setIndexType] = useState<IndexType>('none');
  const [indexPeriod, setIndexPeriod] = useState('4');

  const fmt = (v: number) => formatCurrency(v, currency, currencyFormat);

  const rows: UnifiedPaymentRow[] = useMemo(() => {
    const result: UnifiedPaymentRow[] = [];

    for (const inst of installments) {
      if (inst.year !== year || inst.month !== month) continue;
      const plan = plans.find((p) => p.id === inst.planId);
      if (!plan) continue;
      if (kindFilter !== 'all' && plan.kind !== kindFilter) continue;

      const cardOverride = fixedCardOverrides.find(
        (o) => o.planId === plan.id && o.year === year && o.month === month,
      );
      const effectiveCardId = cardOverride ? cardOverride.paymentMethodId : inst.paymentMethodId;
      const effectiveCard = effectiveCardId ? cards.find((c) => c.id === effectiveCardId) : null;
      const effectiveSpaceId = effectiveCard ? effectiveCard.spaceId : plan.spaceId;

      if (spaceFilter === 'personal' && effectiveSpaceId) continue;
      if (spaceFilter !== 'all' && spaceFilter !== 'personal' && effectiveSpaceId !== spaceFilter) {
        continue;
      }

      let resolvedAmount = inst.amount;
      let valueSource: 'manual' | 'estimated' | 'indexed' = 'manual';
      let estimatedAmount: number | null = null;

      if (plan.kind === 'fixed') {
        const planHistory = fixedValues.filter((fv) => fv.planId === plan.id);
        const activeVal = resolveFixedExpenseValue(planHistory, year, month);
        if (activeVal) {
          resolvedAmount = activeVal.amount;
          valueSource = activeVal.source;
        }
        if (plan.indexType !== 'none' && plan.indexPeriodMonths) {
          const rates = indexRates
            .filter((r) => r.indexName === plan.indexType)
            .slice(-3)
            .map((r) => r.value);
          if (rates.length > 0) {
            estimatedAmount = estimateIndexedAdjustment(resolvedAmount, plan.indexPeriodMonths, rates);
          }
        }
      }

      result.push({
        installmentId: inst.id,
        plan,
        effectiveCardId,
        installmentNumber: inst.installmentNumber,
        amount: resolvedAmount,
        estimatedAmount,
        valueSource,
        isPaid: inst.isPaid,
      });
    }

    return result;
  }, [installments, plans, cards, fixedCardOverrides, fixedValues, indexRates, year, month, kindFilter, spaceFilter]);

  const sortedCards = useMemo(() => sortCardsByDueDate(cards, year, month), [cards, year, month]);

  // Group by card ordered by dueDate asc, plus "Gastos fijos" group at end (or by paid status)
  const groups = useMemo(() => {
    const list: { key: string; title: string; dueLabel: string; cardId: string | null; items: UnifiedPaymentRow[] }[] = [];

    for (const card of sortedCards) {
      const items = rows
        .filter((r) => r.effectiveCardId === card.id)
        .sort((a, b) => Number(a.isPaid) - Number(b.isPaid));
      if (items.length === 0) continue;
      const { dueDate } = resolveCardDatesForMonth(card, year, month);
      list.push({
        key: card.id,
        title: card.name,
        dueLabel: `Vence ${dueDate.getDate()}/${dueDate.getMonth() + 1}`,
        cardId: card.id,
        items,
      });
    }

    const noCardItems = rows
      .filter((r) => r.effectiveCardId === null)
      .sort((a, b) => Number(a.isPaid) - Number(b.isPaid));
    if (noCardItems.length > 0) {
      list.push({
        key: 'no-card',
        title: es.payments.groupFixedNoCard,
        dueLabel: 'Mensual',
        cardId: null,
        items: noCardItems,
      });
    }

    return list;
  }, [sortedCards, rows, year, month]);

  const sharedSpaces = useMemo(
    () => spaces.filter((s) => s.spaceType !== 'personal'),
    [spaces],
  );

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!desc.trim() || !Number.isFinite(numAmount)) return;
    const targetCardId = kind === 'fixed' && cardId === '' ? null : cardId || null;
    const targetCard = targetCardId ? cards.find((c) => c.id === targetCardId) : null;
    const resolvedSpaceId = targetCard ? targetCard.spaceId : formSpaceId || null;
    onCreateExpense({
      description: desc.trim(),
      kind,
      paymentMethodId: targetCardId,
      spaceId: resolvedSpaceId,
      amount: numAmount,
      totalInstallments: kind === 'installments' ? Math.max(2, Number(totalInst) || 2) : 1,
      startInstallment: kind === 'installments' ? Math.max(1, Number(startInst) || 1) : 1,
      indexType: kind === 'fixed' ? indexType : 'none',
      indexPeriodMonths: kind === 'fixed' && indexType !== 'none' ? Number(indexPeriod) || 4 : null,
    });
    setDesc('');
    setAmount('');
    setShowAddModal(false);
  };

  const handleSync = async () => {
    const msg = await onSyncIndices();
    setSyncMessage(msg);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">{es.payments.title}</h1>
          <p className="text-sm text-[#94A3B8]">{es.payments.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {es.payments.syncIndicesBtn}
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: accent.hex }}
          >
            <Plus className="h-4 w-4" />
            {es.payments.newExpense}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-lg border border-white/10 bg-[#171B24] px-4 py-2 text-xs text-emerald-300">
          {syncMessage}
        </div>
      )}

      {/* Filtros: Espacio + Tipo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#171B24] p-1">
          {[
            { id: 'all', label: 'Todos los espacios' },
            { id: 'personal', label: 'Personal' },
            ...sharedSpaces.map((s) => ({ id: s.id, label: s.name })),
          ].map((sp) => {
            const active = spaceFilter === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpaceFilter(sp.id)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
                style={active ? { backgroundColor: accent.hex } : undefined}
              >
                {sp.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'single', 'installments', 'fixed'] as const).map((f) => {
            const label =
              f === 'all'
                ? es.payments.filterAll
                : f === 'single'
                  ? es.payments.filterSingle
                  : f === 'installments'
                    ? es.payments.filterInstallments
                    : es.payments.filterFixed;
            const active = kindFilter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setKindFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active ? 'text-white' : 'bg-[#171B24] text-[#94A3B8] hover:text-white'
                }`}
                style={active ? { backgroundColor: accent.hex } : undefined}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grupos */}
      {groups.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#171B24] p-8 text-center text-sm text-[#94A3B8]">
          {es.payments.emptyPayments}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const total = group.items.reduce((acc, i) => acc + i.amount, 0);
            const allPaid = group.items.every((i) => i.isPaid);
            return (
              <section key={group.key} className="rounded-xl border border-white/10 bg-[#171B24] overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">{group.title}</h2>
                    <p className="text-xs text-[#64748B]">{group.dueLabel}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-white">{fmt(total)}</span>
                    <button
                      type="button"
                      onClick={() => onToggleCardPaid(group.cardId, !allPaid)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#E2E8F0] hover:bg-white/10"
                    >
                      {allPaid ? es.payments.markCardUnpaid : es.payments.markCardPaid}
                    </button>
                  </div>
                </header>

                <div className="divide-y divide-white/5">
                  {group.items.map((item) => (
                    <div
                      key={item.installmentId}
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                        item.isPaid ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleInstallmentPaid(item.installmentId)}
                          className="text-[#94A3B8] hover:text-white"
                          title={item.isPaid ? es.payments.markItemUnpaid : es.payments.markItemPaid}
                        >
                          {item.isPaid ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm font-medium ${item.isPaid ? 'line-through text-[#94A3B8]' : 'text-white'}`}>
                              {item.plan.description}
                            </span>
                            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#CBD5E1]">
                              {item.plan.kind === 'installments'
                                ? `${item.installmentNumber}/${item.plan.totalInstallments}`
                                : es.payments.kindLabels[item.plan.kind]}
                            </span>
                            {item.plan.kind === 'fixed' && item.plan.indexType !== 'none' && (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">
                                <TrendingUp className="h-3 w-3" />
                                {item.plan.indexType.toUpperCase()} c/{item.plan.indexPeriodMonths}m
                              </span>
                            )}
                          </div>
                          {item.estimatedAmount && (
                            <p className="mt-0.5 text-[11px] text-amber-300/90">
                              Próximo aumento estimado ({item.plan.indexType.toUpperCase()}): {fmt(item.estimatedAmount)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {item.plan.kind === 'fixed' && (
                          <>
                            <select
                              value={item.effectiveCardId ?? ''}
                              onChange={(e) => onSetFixedCardOverride(item.plan.id, e.target.value || null)}
                              title={es.payments.overrideCardMonthLabel}
                              className="rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-[#CBD5E1]"
                            >
                              <option value="">{es.payments.noFixedCardOption}</option>
                              {cards.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFixedPlan(item);
                                setFixedAmountInput(String(item.amount));
                              }}
                              className="rounded border border-white/10 p-1.5 text-[#94A3B8] hover:text-white"
                              title={es.payments.editFixedValueTitle}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <span className="min-w-[100px] text-right text-sm font-semibold text-white">
                          {fmt(item.amount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal Nuevo Gasto */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSubmitNew}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171B24] p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-white">{es.payments.newExpense}</h3>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.descriptionLabel}</label>
              <input
                required
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">Tipo</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ExpenseKind)}
                  className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                >
                  <option value="single">{es.payments.kindLabels.single}</option>
                  <option value="installments">{es.payments.kindLabels.installments}</option>
                  <option value="fixed">{es.payments.kindLabels.fixed}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.amountLabel}</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.cardLabel}</label>
              <select
                value={cardId}
                onChange={(e) => setCardId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
              >
                {kind === 'fixed' && <option value="">{es.payments.noFixedCardOption}</option>}
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {kind === 'fixed' && cardId === '' && (
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">Espacio</label>
                <select
                  value={formSpaceId}
                  onChange={(e) => setFormSpaceId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                >
                  <option value="">Personal</option>
                  {sharedSpaces.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {kind === 'installments' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.totalInstallmentsLabel}</label>
                  <input
                    type="number"
                    min={2}
                    max={120}
                    value={totalInst}
                    onChange={(e) => setTotalInst(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.startInstallmentLabel}</label>
                  <input
                    type="number"
                    min={1}
                    value={startInst}
                    onChange={(e) => setStartInst(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            )}

            {kind === 'fixed' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.indexTypeLabel}</label>
                  <select
                    value={indexType}
                    onChange={(e) => setIndexType(e.target.value as IndexType)}
                    className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                  >
                    <option value="none">{es.payments.indexNone}</option>
                    <option value="ipc">{es.payments.indexIpc}</option>
                    <option value="icl">{es.payments.indexIcl}</option>
                  </select>
                </div>
                {indexType !== 'none' && (
                  <div>
                    <label className="mb-1 block text-xs text-[#94A3B8]">{es.payments.indexPeriodLabel}</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={indexPeriod}
                      onChange={(e) => setIndexPeriod(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#94A3B8]"
              >
                {es.app.cancel}
              </button>
              <button
                type="submit"
                className="rounded-lg px-4 py-2 text-sm font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                {es.app.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Editar Valor Gasto Fijo (propagación hacia adelante) */}
      {editingFixedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#171B24] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">{es.payments.editFixedValueTitle}</h3>
            <p className="text-xs text-[#94A3B8]">
              {editingFixedPlan.plan.description} — {es.payments.editFixedValueHint}
            </p>
            <input
              type="number"
              step="0.01"
              value={fixedAmountInput}
              onChange={(e) => setFixedAmountInput(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
            />
            {editingFixedPlan.estimatedAmount && (
              <button
                type="button"
                onClick={() => setFixedAmountInput(String(editingFixedPlan.estimatedAmount))}
                className="text-xs text-amber-300 underline"
              >
                Usar estimado por índice ({fmt(editingFixedPlan.estimatedAmount)})
              </button>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFixedPlan(null)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-[#94A3B8]"
              >
                {es.app.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = Number(fixedAmountInput);
                  if (Number.isFinite(val)) {
                    onUpdateFixedValue(editingFixedPlan.plan.id, val, 'manual');
                  }
                  setEditingFixedPlan(null);
                }}
                className="rounded-lg px-4 py-1.5 text-sm font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                {es.app.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
