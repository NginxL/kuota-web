import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import { es } from '../i18n/es';
import {
  calculateFullSalarySummary,
  resolveFixedExpenseValue,
  type PayPeriodType,
} from '../lib/calculations';
import {
  createDemoState,
  fetchArgentinaDatosIndices,
  loadKuotaFromSupabase,
  type ExpenseKind,
  type IndexType,
  type KuotaState,
  type UserProfileSettings,
} from '../lib/kuotaStore';
import { supabase } from '../lib/supabase';
import { ACCENT_THEMES, type AccentId } from '../lib/theme';
import { AnalyticsView } from './AnalyticsView';
import { CardsView } from './CardsView';
import { DashboardView } from './DashboardView';
import { FamilySpacesView } from './FamilySpacesView';
import { KuotaLogo } from './KuotaLogo';
import { PaymentsView } from './PaymentsView';
import { ProfileModal } from './ProfileModal';
import { SalaryView } from './SalaryView';
import { SettingsView } from './SettingsView';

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
  { id: 'dashboard', label: es.nav.dashboard, icon: LayoutDashboard },
  { id: 'salary', label: es.nav.salary, icon: Clock },
  { id: 'payments', label: es.nav.payments, icon: Calendar },
  { id: 'cards', label: es.nav.cards, icon: CreditCard },
  { id: 'family', label: es.nav.family, icon: Users },
  { id: 'analytics', label: es.nav.analytics, icon: BarChart3 },
  { id: 'settings', label: es.nav.settings, icon: Settings },
];

export function AppShell({
  userEmail,
  isDemo,
  accentId,
  onChangeAccent,
  onSignOut,
}: AppShellProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [state, setState] = useState<KuotaState>(() => createDemoState(now.getFullYear(), now.getMonth() + 1));

  const accent = ACCENT_THEMES[accentId];

  useEffect(() => {
    if (isDemo || !supabase) return;
    let cancelled = false;
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid || cancelled) return;
      const loaded = await loadKuotaFromSupabase(uid, year, month);
      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        ...loaded,
        profile: loaded.profile ?? prev.profile,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [isDemo, year, month]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  // Compute monthly salary income
  const monthlyIncome = useMemo(() => {
    const totalHours = state.workEntries.reduce((acc, w) => acc + w.hours, 0);
    const sideTotal = state.sideJobEntries.reduce((acc, e) => acc + e.amount, 0);
    return calculateFullSalarySummary(
      totalHours,
      state.profile.defaultHourlyRate,
      state.incomeItems,
      sideTotal,
    ).grandTotal;
  }, [state.workEntries, state.profile.defaultHourlyRate, state.incomeItems, state.sideJobEntries]);

  // Compute card totals for DashboardView
  const { cardTotals, fixedNoCardTotal, fixedNoCardPaid } = useMemo(() => {
    const map = new Map<string, { total: number; paid: number }>();
    let noCardTotal = 0;
    let noCardPaid = 0;

    for (const inst of state.installments) {
      if (inst.year !== year || inst.month !== month) continue;
      const plan = state.plans.find((p) => p.id === inst.planId);
      let amt = inst.amount;
      if (plan?.kind === 'fixed') {
        const fv = resolveFixedExpenseValue(
          state.fixedValues.filter((v) => v.planId === plan.id),
          year,
          month,
        );
        if (fv) amt = fv.amount;
      }
      const override = state.fixedCardOverrides.find(
        (o) => o.planId === inst.planId && o.year === year && o.month === month,
      );
      const effectiveCardId = override ? override.paymentMethodId : inst.paymentMethodId;
      if (!effectiveCardId) {
        noCardTotal += amt;
        if (inst.isPaid) noCardPaid += amt;
      } else {
        const prev = map.get(effectiveCardId) ?? { total: 0, paid: 0 };
        map.set(effectiveCardId, {
          total: prev.total + amt,
          paid: prev.paid + (inst.isPaid ? amt : 0),
        });
      }
    }

    return {
      cardTotals: state.cards.map((card) => {
        const t = map.get(card.id) ?? { total: 0, paid: 0 };
        return { card, total: t.total, paid: t.paid };
      }),
      fixedNoCardTotal: noCardTotal,
      fixedNoCardPaid: noCardPaid,
    };
  }, [state.installments, state.plans, state.fixedValues, state.fixedCardOverrides, state.cards, year, month]);

  // Handlers
  const handleUpdateProfile = (next: Partial<UserProfileSettings>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...next } }));
    if (!isDemo && supabase) {
      supabase.auth.getUser().then(({ data }) => {
        const uid = data.user?.id;
        if (!uid) return;
        supabase
          ?.from('profiles')
          .update({
            full_name: next.fullName,
            currency: next.currency,
            currency_format: next.currencyFormat,
            default_hourly_rate: next.defaultHourlyRate,
            pay_period: next.payPeriod,
            avatar_url: next.avatarUrl,
          })
          .eq('id', uid);
      });
    }
  };

  const handleToggleInstallmentPaid = (installmentId: string) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((i) =>
        i.id === installmentId ? { ...i, isPaid: !i.isPaid } : i,
      ),
    }));
    if (!isDemo && supabase) {
      const target = state.installments.find((i) => i.id === installmentId);
      if (target) {
        supabase
          .from('expense_installments')
          .update({ is_paid: !target.isPaid })
          .eq('id', installmentId);
      }
    }
  };

  const handleToggleCardPaid = (cardId: string | null, markPaid: boolean) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((i) =>
        i.year === year && i.month === month && i.paymentMethodId === cardId
          ? { ...i, isPaid: markPaid }
          : i,
      ),
    }));
  };

  const handleCreateExpense = (input: {
    description: string;
    kind: ExpenseKind;
    paymentMethodId: string | null;
    amount: number;
    totalInstallments: number;
    startInstallment: number;
    indexType: IndexType;
    indexPeriodMonths: number | null;
  }) => {
    const planId = `plan-${Date.now()}`;
    const newPlan = {
      id: planId,
      paymentMethodId: input.paymentMethodId,
      description: input.description,
      category: 'General',
      kind: input.kind,
      installmentAmount: input.amount,
      totalInstallments: input.totalInstallments,
      startYear: year,
      startMonth: month,
      startInstallment: input.startInstallment,
      indexType: input.indexType,
      indexPeriodMonths: input.indexPeriodMonths,
    };
    const newInst = {
      id: `inst-${Date.now()}`,
      planId,
      paymentMethodId: input.paymentMethodId,
      year,
      month,
      installmentNumber: input.startInstallment,
      amount: input.amount,
      isPaid: false,
    };
    setState((prev) => ({
      ...prev,
      plans: [...prev.plans, newPlan],
      installments: [...prev.installments, newInst],
      fixedValues:
        input.kind === 'fixed'
          ? [
              ...prev.fixedValues,
              {
                id: `fv-${Date.now()}`,
                planId,
                effectiveYear: year,
                effectiveMonth: month,
                amount: input.amount,
                source: 'manual',
              },
            ]
          : prev.fixedValues,
    }));
  };

  const handleUpdateFixedValue = (planId: string, amount: number, source: 'manual' | 'indexed') => {
    setState((prev) => {
      const filtered = prev.fixedValues.filter(
        (v) => !(v.planId === planId && v.effectiveYear === year && v.effectiveMonth === month),
      );
      return {
        ...prev,
        fixedValues: [
          ...filtered,
          { id: `fv-${Date.now()}`, planId, effectiveYear: year, effectiveMonth: month, amount, source },
        ],
      };
    });
  };

  const handleSetFixedCardOverride = (planId: string, cardId: string | null) => {
    setState((prev) => {
      const filtered = prev.fixedCardOverrides.filter(
        (o) => !(o.planId === planId && o.year === year && o.month === month),
      );
      return {
        ...prev,
        fixedCardOverrides: [
          ...filtered,
          { id: `fco-${Date.now()}`, planId, year, month, paymentMethodId: cardId },
        ],
      };
    });
  };

  const handleSyncIndices = async () => {
    const fetched = await fetchArgentinaDatosIndices();
    if (fetched.length === 0) return es.payments.indicesError;
    setState((prev) => ({ ...prev, indexRates: fetched }));
    return `${es.payments.indicesSynced} (${fetched.length} registros)`;
  };

  const handleExportJson = async () => {
    let payload: unknown = state;
    if (!isDemo && supabase) {
      const { data } = await supabase.functions.invoke('export-user-data');
      if (data) payload = data;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuota-export-${year}-${month}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0F1218] text-[#F1F5F9] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 bg-[#131722] p-4 flex flex-col justify-between gap-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KuotaLogo hueRotate={accent.logoHueRotate} />
              <span className="font-semibold text-white">{es.app.name}</span>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#94A3B8]">
              {isDemo ? es.app.demoBadge : es.app.supabaseConnected}
            </span>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition whitespace-nowrap ${
                    active ? 'text-white' : 'text-[#94A3B8] hover:bg-white/5 hover:text-white'
                  }`}
                  style={active ? { backgroundColor: accent.hex } : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Avatar & Sign out */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="flex items-center gap-2.5 text-left hover:opacity-85 min-w-0"
          >
            {state.profile.avatarUrl ? (
              <img src={state.profile.avatarUrl} alt="Avatar" className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: accent.hex }}
              >
                {(state.profile.fullName || userEmail || 'K')[0].toUpperCase()}
              </div>
            )}
            <div className="truncate">
              <p className="truncate text-xs font-medium text-white">
                {state.profile.fullName || userEmail}
              </p>
              <p className="truncate text-[10px] text-[#64748B]">{es.profile.title}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            title={es.app.signOut}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Month / Year selector */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#171B24] px-4 py-2.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-white">
              {es.app.monthNames[month - 1]} {year}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {activeSection === 'dashboard' && (
            <DashboardView
              year={year}
              month={month}
              accent={accent}
              currency={state.profile.currency}
              currencyFormat={state.profile.currencyFormat}
              monthlyIncome={monthlyIncome}
              computedPreviousRemainder={120000}
              carryOverOverride={state.profile.carryOverOverride}
              onSetCarryOverOverride={(val) => handleUpdateProfile({ carryOverOverride: val })}
              cardTotals={cardTotals}
              fixedNoCardTotal={fixedNoCardTotal}
              fixedNoCardPaid={fixedNoCardPaid}
              paymentDates={state.paymentDates}
            />
          )}

          {activeSection === 'salary' && (
            <SalaryView
              accent={accent}
              currency={state.profile.currency}
              currencyFormat={state.profile.currencyFormat}
              payPeriod={state.profile.payPeriod}
              hourlyRate={state.profile.defaultHourlyRate}
              onChangePayPeriod={(p: PayPeriodType) => handleUpdateProfile({ payPeriod: p })}
              onChangeHourlyRate={(rate) => handleUpdateProfile({ defaultHourlyRate: rate })}
              workEntries={state.workEntries}
              onAddWorkEntry={(entry) =>
                setState((prev) => ({
                  ...prev,
                  workEntries: [...prev.workEntries, { ...entry, id: `w-${Date.now()}` }],
                }))
              }
              onDeleteWorkEntry={(id) =>
                setState((prev) => ({
                  ...prev,
                  workEntries: prev.workEntries.filter((w) => w.id !== id),
                }))
              }
              incomeItems={state.incomeItems}
              onAddIncomeItem={(item) =>
                setState((prev) => ({
                  ...prev,
                  incomeItems: [...prev.incomeItems, { ...item, id: `ii-${Date.now()}` }],
                }))
              }
              onDeleteIncomeItem={(id) =>
                setState((prev) => ({
                  ...prev,
                  incomeItems: prev.incomeItems.filter((i) => i.id !== id),
                }))
              }
              sideJobs={state.sideJobs}
              sideJobEntries={state.sideJobEntries}
              onAddSideJob={(job) =>
                setState((prev) => ({
                  ...prev,
                  sideJobs: [...prev.sideJobs, { ...job, id: `sj-${Date.now()}` }],
                }))
              }
              onAddSideJobEntry={(entry) =>
                setState((prev) => ({
                  ...prev,
                  sideJobEntries: [...prev.sideJobEntries, { ...entry, id: `sje-${Date.now()}` }],
                }))
              }
            />
          )}

          {activeSection === 'payments' && (
            <PaymentsView
              year={year}
              month={month}
              accent={accent}
              currency={state.profile.currency}
              currencyFormat={state.profile.currencyFormat}
              cards={state.cards}
              plans={state.plans}
              installments={state.installments}
              fixedValues={state.fixedValues}
              fixedCardOverrides={state.fixedCardOverrides}
              indexRates={state.indexRates}
              onToggleInstallmentPaid={handleToggleInstallmentPaid}
              onToggleCardPaid={handleToggleCardPaid}
              onCreateExpense={handleCreateExpense}
              onUpdateFixedValue={handleUpdateFixedValue}
              onSetFixedCardOverride={handleSetFixedCardOverride}
              onSyncIndices={handleSyncIndices}
            />
          )}

          {activeSection === 'cards' && (
            <CardsView year={year} month={month} isDemo={isDemo} accent={accent} />
          )}

          {activeSection === 'family' && (
            <FamilySpacesView
              isDemo={isDemo}
              accent={accent}
              spaces={state.spaces}
              cards={state.cards}
              members={state.householdMembers}
              onCreateSpace={(name, spaceType) =>
                setState((prev) => ({
                  ...prev,
                  spaces: [
                    ...prev.spaces,
                    { id: `sp-${Date.now()}`, name, spaceType, ownerId: 'me', householdId: null },
                  ],
                }))
              }
              onAssignCardSpace={(cardId, spaceId) =>
                setState((prev) => ({
                  ...prev,
                  cards: prev.cards.map((c) => (c.id === cardId ? { ...c, spaceId } : c)),
                }))
              }
              onInviteMember={(email) =>
                setState((prev) => ({
                  ...prev,
                  householdMembers: [
                    ...prev.householdMembers,
                    { id: `hm-${Date.now()}`, householdId: 'hh-1', email, role: 'editor' },
                  ],
                }))
              }
              onRemoveMember={(memberId) =>
                setState((prev) => ({
                  ...prev,
                  householdMembers: prev.householdMembers.filter((m) => m.id !== memberId),
                }))
              }
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              year={year}
              month={month}
              currency={state.profile.currency}
              currencyFormat={state.profile.currencyFormat}
              cards={state.cards}
              plans={state.plans}
              installments={state.installments}
              fixedValues={state.fixedValues}
              indexRates={state.indexRates}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              year={year}
              month={month}
              isDemo={isDemo}
              accentId={accentId}
              accent={accent}
              onChangeAccent={onChangeAccent}
              profile={state.profile}
              onUpdateProfile={handleUpdateProfile}
              cards={state.cards}
              paymentDates={state.paymentDates}
              onAddPayDate={(day) =>
                setState((prev) => ({
                  ...prev,
                  paymentDates: [
                    ...prev.paymentDates,
                    { id: `pd-${Date.now()}`, dayOfMonth: day, label: `Cobro ${day}`, cardIds: [] },
                  ],
                }))
              }
              onDeletePayDate={(id) =>
                setState((prev) => ({
                  ...prev,
                  paymentDates: prev.paymentDates.filter((p) => p.id !== id),
                }))
              }
              onToggleCardInPayDate={(payDateId, cardId) =>
                setState((prev) => ({
                  ...prev,
                  paymentDates: prev.paymentDates.map((pd) =>
                    pd.id === payDateId
                      ? {
                          ...pd,
                          cardIds: pd.cardIds.includes(cardId)
                            ? pd.cardIds.filter((id) => id !== cardId)
                            : [...pd.cardIds, cardId],
                        }
                      : pd,
                  ),
                }))
              }
              auditLogs={state.auditLogs}
              onExportJson={handleExportJson}
            />
          )}
        </div>
      </main>

      <ProfileModal
        isOpen={profileModalOpen}
        isDemo={isDemo}
        userEmail={userEmail}
        fullName={state.profile.fullName}
        avatarUrl={state.profile.avatarUrl}
        accent={accent}
        onClose={() => setProfileModalOpen(false)}
        onUpdateProfile={handleUpdateProfile}
      />
    </div>
  );
}
