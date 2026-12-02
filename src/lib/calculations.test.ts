import { describe, expect, it } from 'vitest';
import {
  calculateExpectedRemainder,
  calculateWorkMonthSummary,
  resolveCardDatesForMonth,
  sortCardsByDueDate,
  summarizeCardInstallments,
} from './calculations';

describe('calculateWorkMonthSummary', () => {
  it('computes biweekly hours, pay, monotributo invoice, and monthly total matching Horas laburo', () => {
    const entries = [
      { dayOfMonth: 1, hoursWorked: 89 },
      { dayOfMonth: 16, hoursWorked: 101 },
    ];
    const summary = calculateWorkMonthSummary(entries, {
      hourlyRate: 7500,
      monotributoAmount: 64270.78,
      monotributoQuincena: 1,
      q1Extras: 0,
      q2Extras: 0,
    });

    expect(summary.q1Hours).toBe(89);
    expect(summary.q2Hours).toBe(101);
    expect(summary.q1Pay).toBe(667500);
    expect(summary.q2Pay).toBe(757500);
    expect(summary.q1ToInvoice).toBeCloseTo(731770.78, 2);
    expect(summary.monthTotal).toBe(1425000);
  });
});

describe('sortCardsByDueDate', () => {
  it('orders cards by dueDay ascending, then alphabetically', () => {
    const sorted = sortCardsByDueDate([
      { id: '1', name: 'mp', dueDay: 17, closingDay: 7 },
      { id: '2', name: 'bna visa', dueDay: 5, closingDay: 24 },
      { id: '3', name: 'Alquiler', dueDay: 1, closingDay: null },
      { id: '4', name: 'bna master', dueDay: 5, closingDay: 24 },
    ]);

    expect(sorted.map((c) => c.name)).toEqual(['Alquiler', 'bna master', 'bna visa', 'mp']);
  });
});

describe('resolveCardDatesForMonth', () => {
  it('computes 3rd Thursday + 13 calendar days for BNA in Dec 2026', () => {
    const { closingDate, dueDate } = resolveCardDatesForMonth(
      {
        dueDay: 1,
        closingDay: null,
        closingRuleType: 'nth_weekday',
        closingOrdinal: 3,
        closingWeekday: 4, // Thursday
        dueOffsetDays: 13,
      },
      2026,
      12,
    );

    expect(closingDate?.getDate()).toBe(17);
    expect(dueDate.getMonth()).toBe(11); // December (0-indexed)
    expect(dueDate.getDate()).toBe(30);
  });

  it('moves weekend due dates back to previous Friday', () => {
    // 3rd Tuesday of Dec 2026 is Dec 15; +11 days = Dec 26 (Saturday) -> Friday Dec 25
    const { dueDate } = resolveCardDatesForMonth(
      {
        dueDay: 1,
        closingDay: null,
        closingRuleType: 'nth_weekday',
        closingOrdinal: 3,
        closingWeekday: 2, // Tuesday
        dueOffsetDays: 11,
      },
      2026,
      12,
    );

    expect(dueDate.getDate()).toBe(25);
  });
});

describe('summarizeCardInstallments', () => {
  it('computes total, paid, and remaining amounts including negative refunds', () => {
    const totals = summarizeCardInstallments([
      { id: '1', paymentMethodId: 'c1', description: 'telecentro', installmentNumber: 1, totalInstallments: 1, amount: 30437.47, isPaid: true },
      { id: '2', paymentMethodId: 'c1', description: 'rappi', installmentNumber: 1, totalInstallments: 1, amount: -3800.17, isPaid: true },
      { id: '3', paymentMethodId: 'c1', description: 'coppel', installmentNumber: 2, totalInstallments: 9, amount: 25210.84, isPaid: false },
    ]);

    expect(totals.totalAmount).toBeCloseTo(51848.14, 2);
    expect(totals.paidAmount).toBeCloseTo(26637.30, 2);
    expect(totals.remainingAmount).toBeCloseTo(25210.84, 2);
  });
});

describe('calculateExpectedRemainder', () => {
  it('computes expected remainder from salary, previous remainder, and total expenses', () => {
    expect(calculateExpectedRemainder(1235000, 350000, 1319969.09)).toBeCloseTo(265030.91, 2);
  });
});
