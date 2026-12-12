import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { es } from '../i18n/es';
import {
  formatCurrency,
  resolveCardDatesForMonth,
  resolveFixedAmountForMonth,
  sortCardsByDueDate,
} from '../lib/calculations';
import {
  fetchMonotributoCategories,
  getIibbForCategory,
  IIBB_PROVINCES,
  isFixedPlanActiveInMonth,
  type CardRecord,
  type ExpenseInstallmentRecord,
  type ExpenseKind,
  type ExpensePlanRecord,
  type FixedExpenseCardOverrideRecord,
  type FixedExpenseValueRecord,
  type IibbProvinceId,
  type IndexRateRecord,
  type IndexType,
  type MonotributoCategory,
  type PaymentDateConfig,
  type PaymentSpaceRecord,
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
  paymentDates: PaymentDateConfig[];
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
    paymentDateId?: string | null;
    purchaseDate: string | null;
    amount: number;
    totalInstallments: number;
    startInstallment: number;
    indexType: IndexType;
    indexPeriodMonths: number | null;
  }) => void;
  onUpdateExpense: (input: {
    planId: string;
    installmentId: string;
    description: string;
    purchaseDate: string | null;
    amount: number;
    kind: ExpenseKind;
    indexType?: IndexType;
    indexPeriodMonths?: number | null;
  }) => void;
  onDeleteExpense: (planId: string) => void;
  onUpdateFixedValue: (planId: string, amount: number, source: 'manual' | 'indexed') => void;
  onSetFixedCardOverride: (planId: string, cardId: string | null) => void;
  onSetPlanPaymentDate: (planId: string, paymentDateId: string | null) => void;
  onSyncIndices: () => Promise<string>;
}

interface UnifiedPaymentRow {
  installmentId: string;
  plan: ExpensePlanRecord;
  effectiveCardId: string | null;
  installmentNumber: number;
  amount: number;
  estimatedAmount: number | null;
  isPaid: boolean;
}

function getInstallmentBadgeClass(current: number, total: number): string {
  const ratio = total > 0 ? current / total : 0;
  if (ratio >= 1) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
  }
  if (ratio >= 0.75) {
    return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
  }
  if (ratio >= 0.4) {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  return 'bg-white/10 text-[#CBD5E1] border-white/10';
}

export function PaymentsView({
  year,
  month,
  accent,
  currency,
  currencyFormat,
  spaces,
  cards,
  paymentDates,
  plans,
  installments,
  fixedValues,
  fixedCardOverrides,
  indexRates,
  onToggleInstallmentPaid,
  onToggleCardPaid,
  onCreateExpense,
  onUpdateExpense,
  onDeleteExpense,
  onSetFixedCardOverride,
  onSetPlanPaymentDate,
  onSyncIndices,
}: PaymentsViewProps) {
  const [kindFilter, setKindFilter] = useState<'all' | ExpenseKind>('all');
  const [spaceFilter, setSpaceFilter] = useState<'all' | 'personal' | string>('all');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [collapsedOverrides, setCollapsedOverrides] = useState<Record<string, boolean>>({});

  // Inline creation row per group key ('no-card' or card.id)
  const [addingInGroupKey, setAddingInGroupKey] = useState<string | null>(null);
  const [newDesc, setNewDesc] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newKind, setNewKind] = useState<ExpenseKind | 'monotributo'>('single');
  const [newAmount, setNewAmount] = useState('');
  const [newTotalInst, setNewTotalInst] = useState('3');
  const [newStartInst, setNewStartInst] = useState('1');
  const [newIndexType, setNewIndexType] = useState<IndexType>('none');
  const [newIndexPeriod, setNewIndexPeriod] = useState('4');
  const [newSpaceId, setNewSpaceId] = useState('');
  const [newPaymentDateId, setNewPaymentDateId] = useState('');
  const [monoCats, setMonoCats] = useState<MonotributoCategory[]>([]);
  const [monoLoading, setMonoLoading] = useState(false);
  const [selectedIibbProv, setSelectedIibbProv] = useState<IibbProvinceId>('none');
  const [selectedMonoCat, setSelectedMonoCat] = useState('A');

  useEffect(() => {
    if (newKind !== 'monotributo' || monoCats.length > 0) return;
    setMonoLoading(true);
    fetchMonotributoCategories()
      .then((cats) => {
        setMonoCats(cats);
        if (cats.length > 0 && !cats.some((c) => c.categoria === selectedMonoCat)) {
          setSelectedMonoCat(cats[0].categoria);
        }
      })
      .finally(() => setMonoLoading(false));
  }, [newKind, monoCats.length, selectedMonoCat]);

  useEffect(() => {
    if (newKind !== 'monotributo' || monoCats.length === 0) return;
    const cat = monoCats.find((c) => c.categoria === selectedMonoCat) ?? monoCats[0];
    if (!cat) return;
    const iibb = getIibbForCategory(selectedIibbProv, cat.categoria);
    setNewDesc(iibb > 0 ? `Monotributo Cat. ${cat.categoria} + IIBB` : `Monotributo Cat. ${cat.categoria}`);
    setNewAmount(String(cat.total + iibb));
  }, [newKind, monoCats, selectedMonoCat, selectedIibbProv]);

  // Inline edit state per installmentId
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editIndexType, setEditIndexType] = useState<IndexType>('none');
  const [editIndexPeriod, setEditIndexPeriod] = useState('4');

  const fmt = (v: number) => formatCurrency(v, currency, currencyFormat);
  const sharedSpaces = useMemo(
    () => spaces.filter((s) => s.spaceType !== 'personal'),
    [spaces],
  );

  const rows: UnifiedPaymentRow[] = useMemo(() => {
    const result: UnifiedPaymentRow[] = [];

    for (const inst of installments) {
      if (inst.year !== year || inst.month !== month) continue;
      const plan = plans.find((p) => p.id === inst.planId);
      if (!plan || plan.kind === 'fixed') continue;
      if (kindFilter !== 'all' && plan.kind !== kindFilter) continue;

      const effectiveCardId = inst.paymentMethodId;
      const effectiveCard = effectiveCardId ? cards.find((c) => c.id === effectiveCardId) : null;
      const effectiveSpaceId = effectiveCard ? effectiveCard.spaceId : plan.spaceId;

      if (spaceFilter === 'personal' && effectiveSpaceId) continue;
      if (spaceFilter !== 'all' && spaceFilter !== 'personal' && effectiveSpaceId !== spaceFilter) {
        continue;
      }

      result.push({
        installmentId: inst.id,
        plan,
        effectiveCardId,
        installmentNumber: inst.installmentNumber,
        amount: inst.amount,
        estimatedAmount: null,
        isPaid: inst.isPaid,
      });
    }

    for (const plan of plans) {
      if (!isFixedPlanActiveInMonth(plan, year, month)) continue;
      if (kindFilter !== 'all' && plan.kind !== kindFilter) continue;

      const cardOverride = fixedCardOverrides.find(
        (o) => o.planId === plan.id && o.year === year && o.month === month,
      );
      const effectiveCardId = cardOverride ? cardOverride.paymentMethodId : plan.paymentMethodId;
      const effectiveCard = effectiveCardId ? cards.find((c) => c.id === effectiveCardId) : null;
      const effectiveSpaceId = effectiveCard ? effectiveCard.spaceId : plan.spaceId;

      if (spaceFilter === 'personal' && effectiveSpaceId) continue;
      if (spaceFilter !== 'all' && spaceFilter !== 'personal' && effectiveSpaceId !== spaceFilter) {
        continue;
      }

      const existingInst = installments.find(
        (i) => i.planId === plan.id && i.year === year && i.month === month,
      );
      const planHistory = fixedValues.filter((fv) => fv.planId === plan.id);
      const resolvedAmount = resolveFixedAmountForMonth(plan, planHistory, indexRates, year, month);

      result.push({
        installmentId: existingInst ? existingInst.id : `fixed:${plan.id}:${year}-${month}`,
        plan,
        effectiveCardId,
        installmentNumber: 1,
        amount: resolvedAmount,
        estimatedAmount: null,
        isPaid: existingInst ? existingInst.isPaid : false,
      });
    }

    return result;
  }, [installments, plans, cards, fixedCardOverrides, fixedValues, indexRates, year, month, kindFilter, spaceFilter]);

  const sortedCards = useMemo(() => sortCardsByDueDate(cards, year, month), [cards, year, month]);

  const groups = useMemo(() => {
    const list: {
      key: string;
      title: string;
      dueLabel: string;
      colorHex: string | null;
      cardId: string | null;
      items: UnifiedPaymentRow[];
    }[] = [];

    const sortPaymentRows = (a: UnifiedPaymentRow, b: UnifiedPaymentRow) =>
      Number(a.isPaid) - Number(b.isPaid) ||
      (a.plan.purchaseDate ?? '9999-99-99').localeCompare(b.plan.purchaseDate ?? '9999-99-99') ||
      a.plan.description.localeCompare(b.plan.description);

    const noCardItems = rows
      .filter((r) => r.effectiveCardId === null)
      .sort(sortPaymentRows);

    list.push({
      key: 'no-card',
      title: es.payments.groupFixedNoCard,
      dueLabel: 'Mensual',
      colorHex: '#64748B',
      cardId: null,
      items: noCardItems,
    });

    for (const card of sortedCards) {
      if (spaceFilter === 'personal' && card.spaceId) continue;
      if (spaceFilter !== 'all' && spaceFilter !== 'personal' && card.spaceId !== spaceFilter) {
        continue;
      }

      const items = rows
        .filter((r) => r.effectiveCardId === card.id)
        .sort(sortPaymentRows);
      const { closingDate, dueDate } = resolveCardDatesForMonth(card, year, month);
      const closingText = closingDate
        ? ` · Cierra ${closingDate.getDate()}/${closingDate.getMonth() + 1}`
        : '';
      list.push({
        key: card.id,
        title: card.name,
        dueLabel: `Vence ${dueDate.getDate()}/${dueDate.getMonth() + 1}${closingText}`,
        colorHex: card.colorHex,
        cardId: card.id,
        items,
      });
    }

    return list;
  }, [sortedCards, rows, year, month, spaceFilter]);

  const openInlineAdd = (groupKey: string, cardId: string | null) => {
    setCollapsedOverrides((prev) => ({ ...prev, [groupKey]: false }));
    setAddingInGroupKey(groupKey);
    setNewDesc('');
    setNewDate(new Date().toISOString().slice(0, 10));
    setNewKind('single');
    setNewAmount('');
    setNewTotalInst('3');
    setNewStartInst('1');
    setNewIndexType('none');
    setNewIndexPeriod('4');
    setNewSpaceId(spaceFilter !== 'all' && spaceFilter !== 'personal' ? spaceFilter : '');
    setNewPaymentDateId('');
    void cardId;
  };

  const handleSaveInlineAdd = (cardId: string | null) => {
    const numAmount = Number(newAmount.replace(/\s/g, '').replace(',', '.'));
    if (!newDesc.trim() || !Number.isFinite(numAmount)) return;
    const card = cardId ? cards.find((c) => c.id === cardId) : null;
    const resolvedKind: ExpenseKind = newKind === 'monotributo' ? 'fixed' : newKind;
    const resolvedSpaceId = card ? card.spaceId : newSpaceId || null;

    onCreateExpense({
      description: newDesc.trim(),
      kind: resolvedKind,
      paymentMethodId: cardId,
      spaceId: resolvedSpaceId,
      paymentDateId: cardId === null ? newPaymentDateId || null : null,
      purchaseDate: newDate || null,
      amount: numAmount,
      totalInstallments: resolvedKind === 'installments' ? Math.max(2, Number(newTotalInst) || 2) : 1,
      startInstallment: resolvedKind === 'installments' ? Math.max(1, Number(newStartInst) || 1) : 1,
      indexType: resolvedKind === 'fixed' ? newIndexType : 'none',
      indexPeriodMonths:
        resolvedKind === 'fixed' && newIndexType !== 'none' ? Number(newIndexPeriod) || 4 : null,
    });
    setAddingInGroupKey(null);
  };

  const startEditRow = (row: UnifiedPaymentRow) => {
    setEditingRowId(row.installmentId);
    setEditDesc(row.plan.description);
    setEditDate(row.plan.purchaseDate ?? '');
    setEditAmount(String(row.amount));
    setEditIndexType(row.plan.indexType);
    setEditIndexPeriod(String(row.plan.indexPeriodMonths ?? 4));
  };

  const saveEditRow = (row: UnifiedPaymentRow) => {
    const normalized = editAmount.replace(/\s/g, '').replace(',', '.');
    const numAmt = Number(normalized);
    if (!editDesc.trim() || !Number.isFinite(numAmt)) return;
    onUpdateExpense({
      planId: row.plan.id,
      installmentId: row.installmentId,
      description: editDesc.trim(),
      purchaseDate: editDate || null,
      amount: numAmt,
      kind: row.plan.kind,
      indexType: row.plan.kind === 'fixed' ? editIndexType : undefined,
      indexPeriodMonths:
        row.plan.kind === 'fixed' && editIndexType !== 'none'
          ? Math.max(1, Number(editIndexPeriod) || 4)
          : null,
    });
    setEditingRowId(null);
  };

  const handleSync = async () => {
    const msg = await onSyncIndices();
    setSyncMessage(msg);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">{es.payments.title}</h1>
          <p className="text-sm text-[#94A3B8]">{es.payments.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {es.payments.syncIndicesBtn}
        </button>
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

        <div className="flex flex-wrap gap-1.5">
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
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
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

      {/* Tablas por tarjeta + Gastos fijos */}
      <div className="space-y-4">
        {groups.map((group) => {
          const total = group.items.reduce((acc, i) => acc + i.amount, 0);
          const allPaid = group.items.length > 0 && group.items.every((i) => i.isPaid);
          const isAddingHere = addingInGroupKey === group.key;
          const isCollapsed =
            !isAddingHere &&
            (collapsedOverrides[group.key] ?? (group.items.length === 0 || allPaid));

          return (
            <section
              key={group.key}
              className="rounded-xl border border-white/10 bg-[#171B24] overflow-hidden"
              style={
                group.colorHex
                  ? { borderLeftWidth: '4px', borderLeftColor: group.colorHex }
                  : undefined
              }
            >
              {/* Cabecera de tarjeta (colapsable) */}
              <header
                className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5"
                style={
                  group.colorHex
                    ? { backgroundImage: `linear-gradient(90deg, ${group.colorHex}18 0%, transparent 55%)` }
                    : undefined
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedOverrides((prev) => ({
                      ...prev,
                      [group.key]: !isCollapsed,
                    }))
                  }
                  className="flex items-center gap-2 text-left hover:opacity-85"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
                  )}
                  <h2 className="text-sm font-semibold text-white">{group.title}</h2>
                  <span className="text-xs text-[#94A3B8]">{group.dueLabel}</span>
                  {group.items.length > 0 && (
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[#94A3B8]">
                      {group.items.length}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white mr-1">{fmt(total)}</span>
                  {group.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onToggleCardPaid(group.cardId, !allPaid)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#E2E8F0] hover:bg-white/10"
                    >
                      {allPaid ? es.payments.markCardUnpaid : es.payments.markCardPaid}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openInlineAdd(group.key, group.cardId)}
                    title="Agregar gasto en esta tarjeta"
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
                    style={{ backgroundColor: accent.hex }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                  </button>
                </div>
              </header>

              {/* Tabla compacta */}
              {!isCollapsed && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/5 bg-white/[0.02] text-[11px] text-[#64748B]">
                    <tr>
                      <th className="w-9 px-3 py-2"></th>
                      <th className="px-3 py-2 font-medium">Descripción</th>
                      <th className="px-3 py-2 font-medium">Fecha</th>
                      <th className="px-3 py-2 font-medium">Cuotas / Tipo</th>
                      <th className="px-3 py-2 text-right font-medium">Monto</th>
                      <th className="w-24 px-3 py-2 text-right font-medium"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {group.items.length === 0 && !isAddingHere && (
                      <tr>
                        <td colSpan={6} className="px-4 py-3 text-center text-xs text-[#64748B]">
                          Sin gastos este mes — tocá <strong>+ Agregar</strong> para cargar uno.
                        </td>
                      </tr>
                    )}

                    {group.items.map((item) => {
                      const isEditing = editingRowId === item.installmentId;

                      return (
                        <tr
                          key={item.installmentId}
                          className={`hover:bg-white/[0.02] ${item.isPaid ? 'opacity-55' : ''}`}
                        >
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => onToggleInstallmentPaid(item.installmentId)}
                              className="text-[#94A3B8] hover:text-white"
                            >
                              {item.isPaid ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <Circle className="h-4 w-4" />
                              )}
                            </button>
                          </td>

                          <td className="px-3 py-2">
                            {isEditing ? (
                              <input
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && saveEditRow(item)}
                                className="w-full min-w-[120px] rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-xs text-white"
                              />
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`font-medium ${
                                    item.isPaid ? 'line-through text-[#94A3B8]' : 'text-white'
                                  }`}
                                >
                                  {item.plan.description}
                                </span>
                                {item.estimatedAmount && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300">
                                    <TrendingUp className="h-3 w-3" />
                                    Est. {fmt(item.estimatedAmount)}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-2 text-[#94A3B8]">
                            {isEditing ? (
                              <input
                                type="date"
                                value={editDate}
                                onChange={(e) => setEditDate(e.target.value)}
                                className="rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-xs text-white"
                              />
                            ) : item.plan.purchaseDate ? (
                              (() => {
                                const [yy, mm, dd] = item.plan.purchaseDate.split('-');
                                return dd && mm && yy ? `${dd}/${mm}/${yy}` : item.plan.purchaseDate;
                              })()
                            ) : (
                              '—'
                            )}
                          </td>

                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.plan.kind === 'installments' ? (
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getInstallmentBadgeClass(
                                    item.installmentNumber,
                                    item.plan.totalInstallments,
                                  )}`}
                                >
                                  {item.installmentNumber}/{item.plan.totalInstallments}
                                </span>
                              ) : (
                                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-[#CBD5E1]">
                                  {es.payments.kindLabels[item.plan.kind]}
                                </span>
                              )}

                              {item.plan.kind === 'fixed' && isEditing && (
                                <div className="flex items-center gap-1">
                                  <select
                                    value={editIndexType}
                                    onChange={(e) => setEditIndexType(e.target.value as IndexType)}
                                    className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-0.5 text-[10px] text-white"
                                  >
                                    <option value="none">Sin índice</option>
                                    <option value="ipc">IPC</option>
                                    <option value="icl">ICL</option>
                                  </select>
                                  {editIndexType !== 'none' && (
                                    <div className="flex items-center gap-0.5 text-[10px] text-[#94A3B8]">
                                      <span>c/</span>
                                      <input
                                        type="number"
                                        min={1}
                                        value={editIndexPeriod}
                                        onChange={(e) => setEditIndexPeriod(e.target.value)}
                                        className="w-10 rounded border border-white/15 bg-[#0F1218] px-1 py-0.5 text-[10px] text-white"
                                      />
                                      <span>m</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {item.effectiveCardId === null && paymentDates.length > 0 && !isEditing && (
                                <select
                                  value={item.plan.paymentDateId ?? ''}
                                  onChange={(e) =>
                                    onSetPlanPaymentDate(item.plan.id, e.target.value || null)
                                  }
                                  className="rounded border border-white/10 bg-[#0F1218] px-1.5 py-0.5 text-[10px] text-[#94A3B8]"
                                  title="Fecha de pago"
                                >
                                  <option value="">Fecha: 1.º (default)</option>
                                  {paymentDates.map((pd) => (
                                    <option key={pd.id} value={pd.id}>
                                      Día {pd.dayOfMonth}
                                      {pd.label ? ` · ${pd.label}` : ''}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {item.plan.kind === 'fixed' && !isEditing && (
                                <>
                                  {item.plan.indexType !== 'none' && item.plan.indexPeriodMonths && (
                                    <span className="rounded-full border border-indigo-400/25 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-200">
                                      {item.plan.indexType.toUpperCase()} c/{item.plan.indexPeriodMonths}m
                                    </span>
                                  )}
                                  <select
                                    value={item.effectiveCardId ?? ''}
                                    onChange={(e) =>
                                      onSetFixedCardOverride(item.plan.id, e.target.value || null)
                                    }
                                    className="rounded border border-white/10 bg-[#0F1218] px-1.5 py-0.5 text-[10px] text-[#94A3B8]"
                                  >
                                    <option value="">Sin tarjeta</option>
                                    {cards.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.name}
                                      </option>
                                    ))}
                                  </select>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-2 text-right font-mono font-semibold text-white">
                            {isEditing ? (
                              <input
                                type="text"
                                inputMode="decimal"
                                value={editAmount}
                                onChange={(e) => setEditAmount(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && saveEditRow(item)}
                                className="w-24 rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-right text-xs text-white"
                              />
                            ) : (
                              fmt(item.amount)
                            )}
                          </td>

                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => saveEditRow(item)}
                                    className="rounded bg-emerald-600 p-1 text-white"
                                    title="Guardar"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRowId(null)}
                                    className="rounded bg-white/10 p-1 text-[#CBD5E1]"
                                    title="Cancelar"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditRow(item)}
                                    className="rounded p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                                    title="Editar"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteExpense(item.plan.id)}
                                    className="rounded p-1 text-rose-400/75 hover:bg-rose-500/15 hover:text-rose-300"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Fila inline para crear gasto en esta tarjeta */}
                    {isAddingHere && (
                      <tr className="bg-white/[0.04]">
                        <td className="px-3 py-2 text-[#64748B]">+</td>
                        <td className="px-3 py-2">
                          <input
                            autoFocus
                            value={newDesc}
                            onChange={(e) => setNewDesc(e.target.value)}
                            placeholder="Descripción..."
                            className="w-full rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="date"
                            value={newDate}
                            onChange={(e) => setNewDate(e.target.value)}
                            className="rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1">
                            <select
                              value={newKind}
                              onChange={(e) =>
                                setNewKind(e.target.value as ExpenseKind | 'monotributo')
                              }
                              className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                            >
                              <option value="single">Pago único</option>
                              <option value="installments">Cuotas</option>
                              <option value="fixed">Gasto fijo</option>
                              <option value="monotributo">Monotributo (auto)</option>
                            </select>
                            {newKind === 'monotributo' && (
                              <div className="flex flex-wrap items-center gap-1">
                                {monoLoading ? (
                                  <span className="text-[10px] text-[#94A3B8]">Cargando ARCA...</span>
                                ) : (
                                  <>
                                    <select
                                      value={selectedIibbProv}
                                      onChange={(e) =>
                                        setSelectedIibbProv(e.target.value as IibbProvinceId)
                                      }
                                      className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                    >
                                      {IIBB_PROVINCES.map((p) => (
                                        <option key={p.id} value={p.id}>
                                          {p.label}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={selectedMonoCat}
                                      onChange={(e) => setSelectedMonoCat(e.target.value)}
                                      className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                    >
                                      {monoCats.map((c) => {
                                        const iibb = getIibbForCategory(
                                          selectedIibbProv,
                                          c.categoria,
                                        );
                                        return (
                                          <option key={c.categoria} value={c.categoria}>
                                            Cat. {c.categoria} — {fmt(c.total + iibb)}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </>
                                )}
                              </div>
                            )}
                            {newKind === 'installments' && (
                              <>
                                <input
                                  type="number"
                                  min={1}
                                  value={newStartInst}
                                  onChange={(e) => setNewStartInst(e.target.value)}
                                  className="w-12 rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                  title="Cuota inicial"
                                />
                                <span className="text-[#64748B]">/</span>
                                <input
                                  type="number"
                                  min={2}
                                  value={newTotalInst}
                                  onChange={(e) => setNewTotalInst(e.target.value)}
                                  className="w-12 rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                  title="Total cuotas"
                                />
                              </>
                            )}
                            {group.cardId === null && (
                              <>
                                <select
                                  value={newSpaceId}
                                  onChange={(e) => setNewSpaceId(e.target.value)}
                                  className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                >
                                  <option value="">Personal</option>
                                  {sharedSpaces.map((sp) => (
                                    <option key={sp.id} value={sp.id}>
                                      {sp.name}
                                    </option>
                                  ))}
                                </select>
                                {paymentDates.length > 0 && (
                                  <select
                                    value={newPaymentDateId}
                                    onChange={(e) => setNewPaymentDateId(e.target.value)}
                                    className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                  >
                                    <option value="">Fecha: 1.º (default)</option>
                                    {paymentDates.map((pd) => (
                                      <option key={pd.id} value={pd.id}>
                                        Día {pd.dayOfMonth}
                                        {pd.label ? ` · ${pd.label}` : ''}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </>
                            )}
                            {newKind === 'fixed' && (
                              <div className="flex items-center gap-1">
                                <select
                                  value={newIndexType}
                                  onChange={(e) => setNewIndexType(e.target.value as IndexType)}
                                  className="rounded border border-white/15 bg-[#0F1218] px-1.5 py-1 text-[11px] text-white"
                                >
                                  <option value="none">Sin índice</option>
                                  <option value="ipc">IPC</option>
                                  <option value="icl">ICL</option>
                                </select>
                                {newIndexType !== 'none' && (
                                  <div className="flex items-center gap-0.5 text-[11px] text-[#94A3B8]">
                                    <span>c/</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={newIndexPeriod}
                                      onChange={(e) => setNewIndexPeriod(e.target.value)}
                                      className="w-11 rounded border border-white/15 bg-[#0F1218] px-1 py-1 text-[11px] text-white"
                                      title="Cada cuántos meses actualiza"
                                    />
                                    <span>m</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={newAmount}
                            onChange={(e) => setNewAmount(e.target.value)}
                            placeholder="0.00"
                            className="w-28 rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-right text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveInlineAdd(group.cardId)}
                              className="rounded bg-emerald-600 p-1 text-white"
                              title="Guardar"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingInGroupKey(null)}
                              className="rounded bg-white/10 p-1 text-[#CBD5E1]"
                              title="Cancelar"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
