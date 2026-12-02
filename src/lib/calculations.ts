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
  closingOrdinal?: number | null; // 1..4 or -1 (last)
  closingWeekday?: number | null; // 0=Sun..6=Sat
  dueOffsetDays?: number | null; // e.g. 13 calendar days for BNA
}

export interface ResolvedCardDates {
  closingDate: Date | null;
  dueDate: Date;
}

function getNthWeekdayOfMonth(year: number, month: number, ordinal: number, weekday: number): Date {
  // month is 1-12
  if (ordinal === -1) {
    const lastDay = new Date(year, month, 0);
    const diff = (lastDay.getDay() - weekday + 7) % 7;
    return new Date(year, month - 1, lastDay.getDate() - diff);
  }
  const firstDay = new Date(year, month - 1, 1);
  const offset = (weekday - firstDay.getDay() + 7) % 7;
  const day = 1 + offset + (ordinal - 1) * 7;
  return new Date(year, month - 1, day);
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
    const closingDate = getNthWeekdayOfMonth(year, month, rule.closingOrdinal, rule.closingWeekday);
    const offset = rule.dueOffsetDays ?? 13;
    const dueDate = new Date(closingDate.getFullYear(), closingDate.getMonth(), closingDate.getDate() + offset);
    // If due date falls on Saturday (6) or Sunday (0), move to previous Friday
    if (dueDate.getDay() === 6) {
      dueDate.setDate(dueDate.getDate() - 1);
    } else if (dueDate.getDay() === 0) {
      dueDate.setDate(dueDate.getDate() - 2);
    }
    return { closingDate, dueDate };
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
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(amount);
}
