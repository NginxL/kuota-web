export interface WorkEntryInput {
  dayOfMonth: number;
  hoursWorked: number;
}

export interface WorkMonthParams {
  hourlyRate: number;
  monotributoAmount: number;
  monotributoQuincena: 1 | 2;
  q1Extras: number;
  q2Extras: number;
}

export interface WorkMonthSummary {
  q1Hours: number;
  q2Hours: number;
  q1Pay: number;
  q2Pay: number;
  q1ToInvoice: number;
  q2ToInvoice: number;
  q1Total: number;
  q2Total: number;
  monthTotal: number;
}

export function calculateWorkMonthSummary(
  entries: WorkEntryInput[],
  params: WorkMonthParams,
): WorkMonthSummary {
  let q1Hours = 0;
  let q2Hours = 0;

  for (const entry of entries) {
    if (entry.dayOfMonth <= 15) {
      q1Hours += entry.hoursWorked;
    } else {
      q2Hours += entry.hoursWorked;
    }
  }

  const q1Pay = q1Hours * params.hourlyRate;
  const q2Pay = q2Hours * params.hourlyRate;
  const q1ToInvoice = q1Pay + (params.monotributoQuincena === 1 ? params.monotributoAmount : 0);
  const q2ToInvoice = q2Pay + (params.monotributoQuincena === 2 ? params.monotributoAmount : 0);
  const q1Total = q1Pay + params.q1Extras;
  const q2Total = q2Pay + params.q2Extras;

  return {
    q1Hours,
    q2Hours,
    q1Pay,
    q2Pay,
    q1ToInvoice,
    q2ToInvoice,
    q1Total,
    q2Total,
    monthTotal: q1Total + q2Total,
  };
}

export interface CardSummary {
  id: string;
  name: string;
  dueDay: number;
  totalAmount: number;
  paidAmount: number;
}

export interface CardInstallmentItem {
  id: string;
  paymentMethodId: string;
  description: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  isPaid: boolean;
}

export interface CardTotals {
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
}

export function summarizeCardInstallments(items: CardInstallmentItem[]): CardTotals {
  let totalAmount = 0;
  let paidAmount = 0;

  for (const item of items) {
    totalAmount += item.amount;
    if (item.isPaid) {
      paidAmount += item.amount;
    }
  }

  return {
    totalAmount,
    paidAmount,
    remainingAmount: totalAmount - paidAmount,
  };
}

export type ClosingRuleType = 'fixed_day' | 'nth_weekday';

export interface CardBillingRule {
  dueDay: number;
  closingDay?: number | null;
  closingRuleType?: ClosingRuleType;
  closingOrdinal?: number | null; // 1..4, -2 (penultimate) or -1 (last)
  closingWeekday?: number | null; // 0=Sun..6=Sat
  dueOffsetDays?: number | null; // e.g. 13 calendar days for BNA
}

export interface ResolvedCardDates {
  closingDate: Date | null;
  dueDate: Date;
}

function getNthWeekdayOfMonth(year: number, month: number, ordinal: number, weekday: number): Date {
  // month is 1-12; negative ordinals count from end (-1 = last, -2 = penultimate)
  if (ordinal < 0) {
    const lastDay = new Date(year, month, 0);
    const diff = (lastDay.getDay() - weekday + 7) % 7;
    return new Date(year, month - 1, lastDay.getDate() - diff + (ordinal + 1) * 7);
  }
  const firstDay = new Date(year, month - 1, 1);
  const offset = (weekday - firstDay.getDay() + 7) % 7;
  const day = 1 + offset + (ordinal - 1) * 7;
  return new Date(year, month - 1, day);
}

function computeNthWeekdayDueDate(
  rule: CardBillingRule,
  closingYear: number,
  closingMonth: number,
): ResolvedCardDates {
  const closingDate = getNthWeekdayOfMonth(
    closingYear,
    closingMonth,
    rule.closingOrdinal!,
    rule.closingWeekday!,
  );
  const offset = rule.dueOffsetDays ?? 13;
  const dueDate = new Date(
    closingDate.getFullYear(),
    closingDate.getMonth(),
    closingDate.getDate() + offset,
  );
  // If due date falls on Saturday (6) or Sunday (0), move to previous Friday
  if (dueDate.getDay() === 6) {
    dueDate.setDate(dueDate.getDate() - 1);
  } else if (dueDate.getDay() === 0) {
    dueDate.setDate(dueDate.getDate() - 2);
  }
  return { closingDate, dueDate };
}

export function resolveCardDatesForMonth(
  rule: CardBillingRule,
  year: number,
  month: number,
): ResolvedCardDates {
  if (
    rule.closingRuleType === 'nth_weekday' &&
    rule.closingOrdinal &&
    rule.closingWeekday !== null &&
    rule.closingWeekday !== undefined
  ) {
    const current = computeNthWeekdayDueDate(rule, year, month);
    const dueTotal = current.dueDate.getFullYear() * 12 + current.dueDate.getMonth();
    const targetTotal = year * 12 + (month - 1);
    if (dueTotal > targetTotal) {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      return computeNthWeekdayDueDate(rule, prevYear, prevMonth);
    }
    return current;
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const safeDueDay = Math.min(rule.dueDay, daysInMonth);
  const dueDate = new Date(year, month - 1, safeDueDay);
  const closingDate = rule.closingDay
    ? new Date(year, month - 1, Math.min(rule.closingDay, daysInMonth))
    : null;

  return { closingDate, dueDate };
}

export function sortCardsByDueDate<T extends CardBillingRule & { name: string }>(
  cards: T[],
  year = 2026,
  month = 12,
): T[] {
  return [...cards].sort((a, b) => {
    const aDue = resolveCardDatesForMonth(a, year, month).dueDate.getTime();
    const bDue = resolveCardDatesForMonth(b, year, month).dueDate.getTime();
    return aDue - bDue || a.name.localeCompare(b.name);
  });
}

export function calculateExpectedRemainder(
  salary: number,
  previousMonthRemainder: number,
  totalExpenses: number,
): number {
  return salary + previousMonthRemainder - totalExpenses;
}

export function formatARS(amount: number): string {
  return formatCurrency(amount, 'ARS', 'es-AR');
}

export function formatCurrency(amount: number, currency = 'ARS', locale = 'es-AR'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

/**
 * Checks if a given payDay (1..31) falls between a card's closing day and due day.
 * Handles wrap-around when closingDay > dueDay (e.g. closing 24th, due 5th of next month).
 */
export function isPayDateBetweenClosingAndDue(
  rule: CardBillingRule,
  payDay: number,
  year: number,
  month: number,
): boolean {
  const { closingDate, dueDate } = resolveCardDatesForMonth(rule, year, month);
  const dueDay = dueDate.getDate();
  if (!closingDate) {
    return payDay <= dueDay;
  }
  const closingDay = closingDate.getDate();
  if (closingDay <= dueDay) {
    return payDay >= closingDay && payDay <= dueDay;
  }
  // Wraps across month boundary (e.g. closes 24th, due 5th)
  return payDay >= closingDay || payDay <= dueDay;
}

export interface FixedExpenseValuePoint {
  effectiveYear: number;
  effectiveMonth: number;
  amount: number;
  source: 'manual' | 'estimated' | 'indexed';
}

/**
 * Resolves the active amount for a fixed expense in (year, month).
 * Any edit in a given month propagates forward to subsequent months until overridden.
 */
export function resolveFixedExpenseValue(
  history: FixedExpenseValuePoint[],
  year: number,
  month: number,
): FixedExpenseValuePoint | null {
  const targetKey = year * 12 + month;
  let best: FixedExpenseValuePoint | null = null;
  let bestKey = -1;

  for (const point of history) {
    const key = point.effectiveYear * 12 + point.effectiveMonth;
    if (key <= targetKey && key >= bestKey) {
      best = point;
      bestKey = key;
    }
  }
  return best;
}

/**
 * Estimates the next periodic indexed amount (e.g. quarterly/quadrimestral IPC or ICL)
 * using the average of the most recent monthly rates compounded over `periodMonths`.
 */
export function estimateIndexedAdjustment(
  baseAmount: number,
  periodMonths: number,
  recentMonthlyRatesPercent: number[],
): number {
  if (baseAmount <= 0 || periodMonths <= 0 || recentMonthlyRatesPercent.length === 0) {
    return baseAmount;
  }
  const avgRate =
    recentMonthlyRatesPercent.reduce((acc, r) => acc + r, 0) / recentMonthlyRatesPercent.length;
  const factor = Math.pow(1 + avgRate / 100, periodMonths);
  return Math.round(baseAmount * factor * 100) / 100;
}

export interface FixedIndexRateInput {
  indexName: 'ipc' | 'icl';
  year: number;
  month: number;
  value: number;
}

export interface FixedPlanAmountInput {
  installmentAmount: number;
  startYear: number;
  startMonth: number;
  indexType: 'none' | 'ipc' | 'icl';
  indexPeriodMonths: number | null;
}

/**
 * Resolves the effective amount for a fixed expense in (year, month):
 * - Starts from the latest manual/fixed value at or before (year, month), or plan.installmentAmount.
 * - From that base month onward, every `indexPeriodMonths` elapsed, compounds the selected index
 *   using actual monthly rates where available and the recent 3-month average for future months.
 */
export function resolveFixedAmountForMonth(
  plan: FixedPlanAmountInput,
  planHistory: FixedExpenseValuePoint[],
  indexRates: FixedIndexRateInput[],
  year: number,
  month: number,
): number {
  const activeVal = resolveFixedExpenseValue(planHistory, year, month);
  const baseAmount = activeVal ? activeVal.amount : plan.installmentAmount;
  if (plan.indexType === 'none' || !plan.indexPeriodMonths || plan.indexPeriodMonths <= 0) {
    return baseAmount;
  }

  const baseYear = activeVal ? activeVal.effectiveYear : plan.startYear;
  const baseMonth = activeVal ? activeVal.effectiveMonth : plan.startMonth;
  const baseTotal = baseYear * 12 + (baseMonth - 1);
  const targetTotal = year * 12 + (month - 1);
  const monthsElapsed = targetTotal - baseTotal;
  if (monthsElapsed <= 0) {
    return baseAmount;
  }

  const periodsElapsed = Math.floor(monthsElapsed / plan.indexPeriodMonths);
  if (periodsElapsed <= 0) {
    return baseAmount;
  }

  const matchingRates = indexRates
    .filter((r) => r.indexName === plan.indexType)
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  if (matchingRates.length === 0) {
    return baseAmount;
  }

  const rateByTotal = new Map<number, number>();
  for (const r of matchingRates) {
    rateByTotal.set(r.year * 12 + (r.month - 1), r.value);
  }
  const recent = matchingRates.slice(-3).map((r) => r.value);
  const fallbackRate = recent.reduce((acc, v) => acc + v, 0) / recent.length;

  const totalIndexedMonths = periodsElapsed * plan.indexPeriodMonths;
  let factor = 1;
  for (let k = 0; k < totalIndexedMonths; k++) {
    const r = rateByTotal.get(baseTotal + k) ?? fallbackRate;
    factor *= 1 + r / 100;
  }

  return Math.round(baseAmount * factor * 100) / 100;
}

export type PayPeriodType = 'monthly' | 'weekly' | 'biweekly';

export interface IncomeItemInput {
  mode: 'fixed' | 'percent';
  value: number;
}

export interface SalaryCalculationResult {
  basePay: number;
  itemsTotal: number;
  toInvoice: number;
  sideJobsTotal: number;
  grandTotal: number;
}

export function calculateFullSalarySummary(
  totalHours: number,
  hourlyRate: number,
  incomeItems: IncomeItemInput[],
  sideJobsTotal: number,
): SalaryCalculationResult {
  const basePay = totalHours * hourlyRate;
  let itemsTotal = 0;
  for (const item of incomeItems) {
    if (item.mode === 'fixed') {
      itemsTotal += item.value;
    } else {
      itemsTotal += (basePay * item.value) / 100;
    }
  }
  const toInvoice = basePay + itemsTotal;
  return {
    basePay,
    itemsTotal,
    toInvoice,
    sideJobsTotal,
    grandTotal: toInvoice + sideJobsTotal,
  };
}

export function calculateHoursFromTimes(inTime: string, outTime: string): number {
  const [ih, im] = inTime.split(':').map(Number);
  const [oh, om] = outTime.split(':').map(Number);
  if (!Number.isFinite(ih) || !Number.isFinite(im) || !Number.isFinite(oh) || !Number.isFinite(om)) {
    return 0;
  }
  const diffMinutes = oh * 60 + om - (ih * 60 + im);
  return diffMinutes > 0 ? Math.round((diffMinutes / 60) * 100) / 100 : 0;
}

/**
 * Returns all weekday (Mon-Fri) day-of-month numbers for (year, month) excluding holidays.
 */
export function getWorkingDaysInMonth(year: number, month: number, holidays: number[] = []): number[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const holidaySet = new Set(holidays);
  const result: number[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow !== 0 && dow !== 6 && !holidaySet.has(d)) {
      result.push(d);
    }
  }
  return result;
}

/**
 * Maps a day of month (1..31) to its period index (1-based) for biweekly, weekly, or monthly pay.
 */
export function getPeriodIndexForDay(day: number, payPeriod: PayPeriodType): number {
  if (payPeriod === 'monthly') return 1;
  if (payPeriod === 'biweekly') return day <= 15 ? 1 : 2;
  // weekly: 1-7 -> 1, 8-14 -> 2, 15-21 -> 3, 22-28 -> 4, 29-31 -> 5
  return Math.min(5, Math.ceil(day / 7));
}

/**
 * Returns the previous calendar year and month (1..12) for a given (year, month).
 */
export function getPreviousYearMonth(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/**
 * Returns true if a side-job entry belongs to the target YYYY-MM month.
 */
export function isSideJobEntryInMonth(
  entryDate: string | null | undefined,
  collectedAt: string | null | undefined,
  targetMonthKey: string,
): boolean {
  const ref = (collectedAt || entryDate || '').slice(0, 7);
  if (!ref) return true;
  return ref === targetMonthKey;
}

/**
 * Resolves the billing (year, month) in which a new expense should start,
 * advancing to the next month when `purchaseDate` falls after the card's closing date.
 */
export function resolveBillingStartMonth(
  card: CardBillingRule | null | undefined,
  purchaseDateStr: string | null | undefined,
  fallbackYear: number,
  fallbackMonth: number,
): { year: number; month: number } {
  if (!card || !purchaseDateStr) {
    return { year: fallbackYear, month: fallbackMonth };
  }
  const match = purchaseDateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { year: fallbackYear, month: fallbackMonth };
  }
  const pYear = Number(match[1]);
  const pMonth = Number(match[2]);
  const pDay = Number(match[3]);
  const purchaseDate = new Date(pYear, pMonth - 1, pDay);

  const hasClosingRule =
    card.closingRuleType === 'nth_weekday' ||
    (card.closingDay !== null && card.closingDay !== undefined);
  if (!hasClosingRule) {
    return { year: pYear, month: pMonth };
  }

  for (let offset = 0; offset <= 2; offset++) {
    const total = pYear * 12 + (pMonth - 1) + offset;
    const cy = Math.floor(total / 12);
    const cm = (total % 12) + 1;

    let closingDate: Date | null = null;
    if (card.closingRuleType === 'nth_weekday') {
      closingDate = resolveCardDatesForMonth(card, cy, cm).closingDate;
    } else if (card.closingDay) {
      if (card.closingDay <= card.dueDay) {
        const dim = new Date(cy, cm, 0).getDate();
        closingDate = new Date(cy, cm - 1, Math.min(card.closingDay, dim));
      } else {
        const prevTotal = cy * 12 + (cm - 1) - 1;
        const py = Math.floor(prevTotal / 12);
        const pm = (prevTotal % 12) + 1;
        const dim = new Date(py, pm, 0).getDate();
        closingDate = new Date(py, pm - 1, Math.min(card.closingDay, dim));
      }
    }

    if (closingDate && purchaseDate.getTime() <= closingDate.getTime()) {
      return { year: cy, month: cm };
    }
  }

  return { year: pYear, month: pMonth };
}
