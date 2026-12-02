import type { CardNetwork } from '../components/CardsView';
import { getWorkingDaysInMonth, type ClosingRuleType, type PayPeriodType } from './calculations';
import { supabase } from './supabase';

export interface PaymentSpaceRecord {
  id: string;
  name: string;
  spaceType: 'personal' | 'family' | 'custom';
  ownerId: string;
  householdId: string | null;
}

export interface CardRecord {
  id: string;
  name: string;
  dueDay: number;
  closingDay: number | null;
  closingRuleType: ClosingRuleType;
  closingOrdinal: number | null;
  closingWeekday: number | null;
  dueOffsetDays: number | null;
  colorHex: string;
  network: CardNetwork;
  spaceId: string | null;
}

export interface PaymentDateConfig {
  id: string;
  dayOfMonth: number;
  label: string;
  cardIds: string[];
}

export type ExpenseKind = 'single' | 'installments' | 'fixed';
export type IndexType = 'none' | 'ipc' | 'icl';

export interface ExpensePlanRecord {
  id: string;
  paymentMethodId: string | null;
  description: string;
  category: string;
  kind: ExpenseKind;
  installmentAmount: number;
  totalInstallments: number;
  startYear: number;
  startMonth: number;
  startInstallment: number;
  indexType: IndexType;
  indexPeriodMonths: number | null;
}

export interface ExpenseInstallmentRecord {
  id: string;
  planId: string;
  paymentMethodId: string | null;
  year: number;
  month: number;
  installmentNumber: number;
  amount: number;
  isPaid: boolean;
}

export interface FixedExpenseValueRecord {
  id: string;
  planId: string;
  effectiveYear: number;
  effectiveMonth: number;
  amount: number;
  source: 'manual' | 'estimated' | 'indexed';
}

export interface FixedExpenseCardOverrideRecord {
  id: string;
  planId: string;
  year: number;
  month: number;
  paymentMethodId: string | null;
}

export interface IndexRateRecord {
  indexName: 'ipc' | 'icl';
  year: number;
  month: number;
  value: number; // monthly % e.g. 2.8
}

export interface WorkEntryRecord {
  id: string;
  day: number;
  inTime: string;
  outTime: string;
  hours: number;
  notes: string;
}

export interface IncomeItemRecord {
  id: string;
  name: string;
  mode: 'fixed' | 'percent';
  value: number;
  isDefault: boolean;
  quincena: 1 | 2;
  effectiveYear?: number;
  effectiveMonth?: number;
  endedAtKey?: string | null; // YYYY-MM from which this item is deleted/hidden onward
}

export function isIncomeItemActiveInMonth(
  item: IncomeItemRecord,
  year: number,
  month: number,
): boolean {
  const targetKey = getMonthKey(year, month);
  if (item.effectiveYear && item.effectiveMonth) {
    const startKey = getMonthKey(item.effectiveYear, item.effectiveMonth);
    if (targetKey < startKey) return false;
  }
  if (item.endedAtKey && targetKey >= item.endedAtKey) {
    return false;
  }
  return true;
}

export interface SideJobRecord {
  id: string;
  name: string;
  client: string;
  rateType: 'fixed' | 'hourly';
  defaultRate: number;
}

export interface SideJobEntryRecord {
  id: string;
  sideJobId: string;
  description: string;
  rateType: 'fixed' | 'hourly';
  hours: number;
  hourlyRate: number;
  amount: number;
  currency: 'ARS' | 'USD';
  collected: boolean;
  collectedAt: string | null;
  entryDate: string;
  notes: string;
}

export interface HouseholdMemberRecord {
  id: string;
  householdId: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entity: string;
  createdAt: string;
}

export interface SalaryPeriodSettlement {
  periodIndex: number; // 1 or 2 for biweekly, 1..5 for weekly, 1 for monthly
  hourlyRate: number;
  extrasAmount: number;
  invoiced: boolean;
  invoicedAmount: number | null;
  invoicedAt: string | null;
  extrasCollected: boolean;
  extrasCollectedAt: string | null;
}

export interface SalaryMonthSnapshot {
  monthKey: string; // YYYY-MM
  payPeriod: PayPeriodType;
  periods: SalaryPeriodSettlement[];
  totalHours: number;
  totalInvoiced: number;
  totalExtrasCollected: number;
  closedAt: string;
}

export interface UserProfileSettings {
  fullName: string;
  currency: string;
  currencyFormat: string;
  defaultHourlyRate: number;
  defaultStartTime: string;
  defaultEndTime: string;
  includeHolidaysInAuto: boolean;
  payPeriod: PayPeriodType;
  avatarUrl: string | null;
  carryOverOverride: number | null;
}

export interface KuotaState {
  profile: UserProfileSettings;
  spaces: PaymentSpaceRecord[];
  cards: CardRecord[];
  paymentDates: PaymentDateConfig[];
  plans: ExpensePlanRecord[];
  installments: ExpenseInstallmentRecord[];
  fixedValues: FixedExpenseValueRecord[];
  fixedCardOverrides: FixedExpenseCardOverrideRecord[];
  indexRates: IndexRateRecord[];
  workEntries: WorkEntryRecord[];
  workEntriesByMonth: Record<string, WorkEntryRecord[]>;
  holidaysByMonth: Record<string, number[]>;
  salaryPeriodsByMonth: Record<string, SalaryPeriodSettlement[]>;
  salaryHistory: Record<string, SalaryMonthSnapshot>;
  incomeItems: IncomeItemRecord[];
  sideJobs: SideJobRecord[];
  sideJobEntries: SideJobEntryRecord[];
  householdMembers: HouseholdMemberRecord[];
  auditLogs: AuditLogRecord[];
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getDefaultArgentinaHolidays(month: number): number[] {
  const fixedHolidays: Record<number, number[]> = {
    1: [1],
    3: [24],
    4: [2],
    5: [1, 25],
    6: [20],
    7: [9],
    12: [8, 25],
  };
  return fixedHolidays[month] ?? [];
}

export function createEmptyState(year: number, month: number): KuotaState {
  const currentKey = getMonthKey(year, month);
  const defaultHolidays = getDefaultArgentinaHolidays(month);
  const workingDays = getWorkingDaysInMonth(year, month, defaultHolidays);
  const workEntries: WorkEntryRecord[] = workingDays.map((day) => ({
    id: `w-${currentKey}-${day}`,
    day,
    inTime: '07:00',
    outTime: '17:00',
    hours: 10,
    notes: '',
  }));

  return {
    profile: {
      fullName: '',
      currency: 'ARS',
      currencyFormat: 'es-AR',
      defaultHourlyRate: 7500,
      defaultStartTime: '07:00',
      defaultEndTime: '17:00',
      includeHolidaysInAuto: false,
      payPeriod: 'biweekly',
      avatarUrl: null,
      carryOverOverride: null,
    },
    spaces: [],
    cards: [],
    paymentDates: [],
    plans: [],
    installments: [],
    fixedValues: [],
    fixedCardOverrides: [],
    indexRates: [],
    workEntries,
    workEntriesByMonth: { [currentKey]: workEntries },
    holidaysByMonth: { [currentKey]: defaultHolidays },
    salaryPeriodsByMonth: {},
    salaryHistory: {},
    incomeItems: [],
    sideJobs: [],
    sideJobEntries: [],
    householdMembers: [],
    auditLogs: [],
  };
}

export function createDemoState(year: number, month: number): KuotaState {
  const spaces: PaymentSpaceRecord[] = [
    { id: 'sp-personal', name: 'Personal', spaceType: 'personal', ownerId: 'demo', householdId: null },
    { id: 'sp-family', name: 'Familia', spaceType: 'family', ownerId: 'demo', householdId: 'hh-1' },
  ];

  const cards: CardRecord[] = [
    {
      id: 'c-bna-master',
      name: 'BNA Mastercard',
      dueDay: 5,
      closingDay: null,
      closingRuleType: 'nth_weekday',
      closingOrdinal: 3,
      closingWeekday: 4,
      dueOffsetDays: 13,
      colorHex: '#6366F1',
      network: 'mastercard',
      spaceId: 'sp-personal',
    },
    {
      id: 'c-bna-visa',
      name: 'BNA Visa',
      dueDay: 5,
      closingDay: 24,
      closingRuleType: 'fixed_day',
      closingOrdinal: null,
      closingWeekday: null,
      dueOffsetDays: null,
      colorHex: '#0EA5E9',
      network: 'visa',
      spaceId: 'sp-family',
    },
    {
      id: 'c-carrefour',
      name: 'Carrefour',
      dueDay: 10,
      closingDay: 28,
      closingRuleType: 'fixed_day',
      closingOrdinal: null,
      closingWeekday: null,
      dueOffsetDays: null,
      colorHex: '#EF4444',
      network: 'carrefour',
      spaceId: 'sp-family',
    },
    {
      id: 'c-mp',
      name: 'Mercado Pago',
      dueDay: 17,
      closingDay: 7,
      closingRuleType: 'fixed_day',
      closingOrdinal: null,
      closingWeekday: null,
      dueOffsetDays: null,
      colorHex: '#009EE3',
      network: 'mp',
      spaceId: 'sp-personal',
    },
  ];

  const paymentDates: PaymentDateConfig[] = [
    { id: 'pd-1', dayOfMonth: 1, label: 'Cobro 1', cardIds: ['c-bna-master', 'c-bna-visa'] },
    { id: 'pd-15', dayOfMonth: 15, label: 'Cobro 15', cardIds: ['c-carrefour', 'c-mp'] },
  ];

  const plans: ExpensePlanRecord[] = [
    {
      id: 'p-alquiler',
      paymentMethodId: null,
      description: 'Alquiler departamento',
      category: 'Vivienda',
      kind: 'fixed',
      installmentAmount: 583600,
      totalInstallments: 1,
      startYear: year,
      startMonth: month,
      startInstallment: 1,
      indexType: 'icl',
      indexPeriodMonths: 4,
    },
    {
      id: 'p-telecentro',
      paymentMethodId: 'c-bna-master',
      description: 'Telecentro Internet',
      category: 'Servicios',
      kind: 'fixed',
      installmentAmount: 30437.47,
      totalInstallments: 1,
      startYear: year,
      startMonth: month,
      startInstallment: 1,
      indexType: 'ipc',
      indexPeriodMonths: 1,
    },
    {
      id: 'p-notebook',
      paymentMethodId: 'c-bna-visa',
      description: 'Notebook trabajo',
      category: 'Tecnología',
      kind: 'installments',
      installmentAmount: 131790.04,
      totalInstallments: 6,
      startYear: year,
      startMonth: Math.max(1, month - 1),
      startInstallment: 1,
      indexType: 'none',
      indexPeriodMonths: null,
    },
    {
      id: 'p-super',
      paymentMethodId: 'c-carrefour',
      description: 'Compra mensual supermercado',
      category: 'Supermercado',
      kind: 'single',
      installmentAmount: 89384.25,
      totalInstallments: 1,
      startYear: year,
      startMonth: month,
      startInstallment: 1,
      indexType: 'none',
      indexPeriodMonths: null,
    },
    {
      id: 'p-seguro',
      paymentMethodId: 'c-mp',
      description: 'Seguro celular',
      category: 'Seguros',
      kind: 'installments',
      installmentAmount: 24500,
      totalInstallments: 3,
      startYear: year,
      startMonth: month,
      startInstallment: 1,
      indexType: 'none',
      indexPeriodMonths: null,
    },
  ];

  const installments: ExpenseInstallmentRecord[] = [
    { id: 'i-1', planId: 'p-alquiler', paymentMethodId: null, year, month, installmentNumber: 1, amount: 583600, isPaid: true },
    { id: 'i-2', planId: 'p-telecentro', paymentMethodId: 'c-bna-master', year, month, installmentNumber: 1, amount: 30437.47, isPaid: true },
    { id: 'i-3', planId: 'p-notebook', paymentMethodId: 'c-bna-visa', year, month, installmentNumber: 2, amount: 131790.04, isPaid: false },
    { id: 'i-4', planId: 'p-super', paymentMethodId: 'c-carrefour', year, month, installmentNumber: 1, amount: 89384.25, isPaid: false },
    { id: 'i-5', planId: 'p-seguro', paymentMethodId: 'c-mp', year, month, installmentNumber: 1, amount: 24500, isPaid: false },
  ];

  const fixedValues: FixedExpenseValueRecord[] = [
    { id: 'fv-1', planId: 'p-alquiler', effectiveYear: year, effectiveMonth: month, amount: 583600, source: 'manual' },
    { id: 'fv-2', planId: 'p-telecentro', effectiveYear: year, effectiveMonth: month, amount: 30437.47, source: 'manual' },
  ];

  const indexRates: IndexRateRecord[] = [
    { indexName: 'ipc', year, month: Math.max(1, month - 2), value: 2.7 },
    { indexName: 'ipc', year, month: Math.max(1, month - 1), value: 2.5 },
    { indexName: 'icl', year, month: Math.max(1, month - 2), value: 3.1 },
    { indexName: 'icl', year, month: Math.max(1, month - 1), value: 2.9 },
  ];

  const currentKey = getMonthKey(year, month);
  const defaultHolidays = getDefaultArgentinaHolidays(month);
  const workingDays = getWorkingDaysInMonth(year, month, defaultHolidays);
  const workEntries: WorkEntryRecord[] = workingDays.map((day) => ({
    id: `w-${currentKey}-${day}`,
    day,
    inTime: '07:00',
    outTime: '17:00',
    hours: 10,
    notes: '',
  }));

  const defaultSettlements: SalaryPeriodSettlement[] = [
    {
      periodIndex: 1,
      hourlyRate: 7500,
      extrasAmount: 0,
      invoiced: false,
      invoicedAmount: null,
      invoicedAt: null,
      extrasCollected: false,
      extrasCollectedAt: null,
    },
    {
      periodIndex: 2,
      hourlyRate: 7500,
      extrasAmount: 0,
      invoiced: false,
      invoicedAmount: null,
      invoicedAt: null,
      extrasCollected: false,
      extrasCollectedAt: null,
    },
  ];

  const incomeItems: IncomeItemRecord[] = [];

  const sideJobs: SideJobRecord[] = [];

  const sideJobEntries: SideJobEntryRecord[] = [];

  const householdMembers: HouseholdMemberRecord[] = [
    { id: 'hm-1', householdId: 'hh-1', email: 'valery@kuota.local', role: 'owner' },
  ];

  const auditLogs: AuditLogRecord[] = [
    { id: 'al-1', action: 'SESIÓN_DEMO_INICIADA', entity: 'auth', createdAt: new Date().toISOString() },
  ];

  return {
    profile: {
      fullName: 'Valeria',
      currency: 'ARS',
      currencyFormat: 'es-AR',
      defaultHourlyRate: 7500,
      defaultStartTime: '07:00',
      defaultEndTime: '17:00',
      includeHolidaysInAuto: false,
      payPeriod: 'biweekly',
      avatarUrl: null,
      carryOverOverride: null,
    },
    spaces,
    cards,
    paymentDates,
    plans,
    installments,
    fixedValues,
    fixedCardOverrides: [],
    indexRates,
    workEntries,
    workEntriesByMonth: { [currentKey]: workEntries },
    holidaysByMonth: { [currentKey]: defaultHolidays },
    salaryPeriodsByMonth: { [currentKey]: defaultSettlements },
    salaryHistory: {},
    incomeItems,
    sideJobs,
    sideJobEntries,
    householdMembers,
    auditLogs,
  };
}

export async function fetchArgentinaDatosIndices(): Promise<IndexRateRecord[]> {
  const results: IndexRateRecord[] = [];
  const endpoints: { name: 'ipc' | 'icl'; url: string }[] = [
    { name: 'ipc', url: 'https://api.argentinadatos.com/v1/finanzas/indices/inflacion' },
    { name: 'icl', url: 'https://api.argentinadatos.com/v1/finanzas/indices/icl' },
  ];

  for (const ep of endpoints) {
    try {
      const resp = await fetch(ep.url);
      if (!resp.ok) continue;
      const rows = (await resp.json()) as { fecha: string; valor: number }[];
      for (const row of rows.slice(-6)) {
        const [y, m] = row.fecha.split('-').map(Number);
        if (y && m && Number.isFinite(row.valor)) {
          results.push({ indexName: ep.name, year: y, month: m, value: row.valor });
        }
      }
    } catch {
      // Fallback handled by caller
    }
  }
  return results;
}

export interface MonotributoCategory {
  categoria: string;
  total: number;
}

export type IibbProvinceId = 'none' | 'arba_servicios' | 'caba_agip' | 'chaco_atp';

export const IIBB_PROVINCES: { id: IibbProvinceId; label: string; amounts: Record<string, number> }[] = [
  {
    id: 'arba_servicios',
    label: 'Buenos Aires (ARBA · Servicios)',
    amounts: {
      A: 11505, B: 18720, C: 29260, D: 40685, E: 53850,
      F: 76250, G: 103490, H: 179010, I: 229420, J: 302140, K: 420750,
    },
  },
  {
    id: 'caba_agip',
    label: 'CABA (AGIP)',
    amounts: {
      A: 30025, B: 43990, C: 61675, D: 76570, E: 90070,
      F: 112880, G: 134990, H: 204810, I: 229250, J: 262530, K: 316525,
    },
  },
  {
    id: 'chaco_atp',
    label: 'Chaco (ATP)',
    amounts: {
      A: 10416, B: 16686, C: 24125, D: 38587, E: 51527,
      F: 64410, G: 77281, H: 115675, I: 138278, J: 161857, K: 187053,
    },
  },
  {
    id: 'none',
    label: 'Solo Nacional (sin IIBB)',
    amounts: {},
  },
];

export function getIibbForCategory(provinceId: IibbProvinceId, categoria: string): number {
  const prov = IIBB_PROVINCES.find((p) => p.id === provinceId);
  return prov?.amounts[categoria.toUpperCase()] ?? 0;
}

export async function fetchMonotributoCategories(): Promise<MonotributoCategory[]> {
  try {
    const resp = await fetch('https://categoriasmonotributo.com.ar/datos/categorias-vigentes.json');
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      categorias?: Array<{
        categoria?: string;
        total_mensual?: { servicios?: number; venta_cosas_muebles?: number };
      }>;
    };
    const list = json.categorias ?? [];
    return list
      .filter((c) => c.categoria)
      .map((c) => ({
        categoria: String(c.categoria),
        total: Number(c.total_mensual?.servicios ?? c.total_mensual?.venta_cosas_muebles ?? 0),
      }));
  } catch {
    return [];
  }
}

export async function loadKuotaFromSupabase(
  userId: string,
  year: number,
  month: number,
): Promise<Partial<KuotaState>> {
  if (!supabase) return {};

  const [
    profileRes,
    spacesRes,
    cardsRes,
    payDatesRes,
    payDateCardsRes,
    plansRes,
    instRes,
    fixedValRes,
    fixedCardRes,
    incomeItemsRes,
    sideJobsRes,
    sideJobEntriesRes,
    auditRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('payment_spaces').select('*'),
    supabase.from('payment_methods').select('*').eq('is_active', true),
    supabase.from('payment_dates').select('*').order('day_of_month'),
    supabase.from('payment_date_cards').select('*'),
    supabase.from('expense_plans').select('*'),
    supabase.from('expense_installments').select('*').eq('year', year).eq('month', month),
    supabase.from('fixed_expense_values').select('*'),
    supabase.from('fixed_expense_card_overrides').select('*').eq('year', year).eq('month', month),
    supabase.from('income_items').select('*'),
    supabase.from('side_jobs').select('*'),
    supabase.from('side_job_entries').select('*'),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(20),
  ]);

  const partial: Partial<KuotaState> = {};

  if (profileRes.data) {
    partial.profile = {
      fullName: profileRes.data.full_name ?? '',
      currency: profileRes.data.currency ?? 'ARS',
      currencyFormat: profileRes.data.currency_format ?? 'es-AR',
      defaultHourlyRate: Number(profileRes.data.default_hourly_rate ?? 7500),
      defaultStartTime: '07:00',
      defaultEndTime: '17:00',
      includeHolidaysInAuto: false,
      payPeriod: (profileRes.data.pay_period as PayPeriodType) ?? 'biweekly',
      avatarUrl: profileRes.data.avatar_url ?? null,
      carryOverOverride: null,
    };
  }

  if (spacesRes.data) {
    partial.spaces = spacesRes.data.map((s) => ({
      id: s.id,
      name: s.name,
      spaceType: s.space_type,
      ownerId: s.owner_id,
      householdId: s.household_id,
    }));
  }

  if (cardsRes.data) {
    partial.cards = cardsRes.data.map((c) => ({
      id: c.id,
      name: c.name,
      dueDay: c.due_day,
      closingDay: c.closing_day,
      closingRuleType: c.closing_rule_type ?? 'fixed_day',
      closingOrdinal: c.closing_ordinal,
      closingWeekday: c.closing_weekday,
      dueOffsetDays: c.due_offset_days,
      colorHex: c.color_hex,
      network: (c.network as CardNetwork) ?? 'other',
      spaceId: c.space_id ?? null,
    }));
  }

  if (payDatesRes.data) {
    const links = payDateCardsRes.data ?? [];
    partial.paymentDates = payDatesRes.data.map((pd) => ({
      id: pd.id,
      dayOfMonth: pd.day_of_month,
      label: pd.label || `Cobro ${pd.day_of_month}`,
      cardIds: links.filter((l) => l.payment_date_id === pd.id).map((l) => l.payment_method_id),
    }));
  }

  if (plansRes.data) {
    partial.plans = plansRes.data.map((p) => ({
      id: p.id,
      paymentMethodId: p.payment_method_id,
      description: p.description,
      category: p.category,
      kind: p.kind ?? (p.is_recurring_fixed ? 'fixed' : p.total_installments > 1 ? 'installments' : 'single'),
      installmentAmount: Number(p.installment_amount),
      totalInstallments: p.total_installments,
      startYear: p.start_year,
      startMonth: p.start_month,
      startInstallment: p.start_installment,
      indexType: p.index_type ?? 'none',
      indexPeriodMonths: p.index_period_months ?? null,
    }));
  }

  if (instRes.data) {
    partial.installments = instRes.data.map((i) => ({
      id: i.id,
      planId: i.plan_id,
      paymentMethodId: i.payment_method_id,
      year: i.year,
      month: i.month,
      installmentNumber: i.installment_number,
      amount: Number(i.amount),
      isPaid: i.is_paid,
    }));
  }

  if (fixedValRes.data) {
    partial.fixedValues = fixedValRes.data.map((fv) => ({
      id: fv.id,
      planId: fv.plan_id,
      effectiveYear: fv.effective_year,
      effectiveMonth: fv.effective_month,
      amount: Number(fv.amount),
      source: fv.source,
    }));
  }

  if (fixedCardRes.data) {
    partial.fixedCardOverrides = fixedCardRes.data.map((fc) => ({
      id: fc.id,
      planId: fc.plan_id,
      year: fc.year,
      month: fc.month,
      paymentMethodId: fc.payment_method_id,
    }));
  }

  if (incomeItemsRes.data) {
    partial.incomeItems = incomeItemsRes.data.map((ii) => ({
      id: ii.id,
      name: ii.name,
      mode: ii.mode,
      value: Number(ii.value),
      isDefault: ii.is_default,
      quincena: ii.quincena,
    }));
  }

  if (sideJobsRes.data) {
    partial.sideJobs = sideJobsRes.data.map((sj) => ({
      id: sj.id,
      name: sj.name,
      client: sj.client,
      rateType: sj.rate_type,
      defaultRate: Number(sj.default_rate),
    }));
  }

  if (sideJobEntriesRes.data) {
    partial.sideJobEntries = sideJobEntriesRes.data.map((e) => ({
      id: e.id,
      sideJobId: e.side_job_id,
      description: e.notes || 'Trabajo aparte',
      rateType: Number(e.hours) > 0 ? 'hourly' : 'fixed',
      hours: Number(e.hours),
      hourlyRate: Number(e.hours) > 0 ? Number(e.amount) / Number(e.hours) : 0,
      amount: Number(e.amount),
      currency: 'ARS',
      collected: false,
      collectedAt: null,
      entryDate: e.entry_date,
      notes: e.notes ?? '',
    }));
  }

  if (auditRes.data) {
    partial.auditLogs = auditRes.data.map((a) => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      createdAt: a.created_at,
    }));
  }

  return partial;
}
