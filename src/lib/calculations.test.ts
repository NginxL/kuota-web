import { describe, expect, it } from 'vitest';
import {
  calculateExpectedRemainder,
  calculateFullSalarySummary,
  calculateHoursFromTimes,
  calculateWorkMonthSummary,
  estimateIndexedAdjustment,
  getPeriodIndexForDay,
  getPreviousYearMonth,
  getWorkingDaysInMonth,
  isPayDateBetweenClosingAndDue,
  isSideJobEntryInMonth,
  resolveBillingStartMonth,
  resolveCardDatesForMonth,
  resolveFixedAmountForMonth,
  resolveFixedExpenseValue,
  sortCardsByDueDate,
  summarizeCardInstallments,
} from './calculations';
import { isFixedPlanActiveInMonth } from './kuotaStore';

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

  it('uses previous month closing when current month closing + offset falls in next month (BNA 4th Thursday in Dec 2026)', () => {
    // 4th Thursday of Dec 2026 is Dec 24; +13 days would be Jan 6, 2027.
    // The due date falling IN Dec 2026 comes from Nov 26 (4th Thursday of Nov) + 13 days = Dec 9.
    const { closingDate, dueDate } = resolveCardDatesForMonth(
      {
        dueDay: 1,
        closingDay: null,
        closingRuleType: 'nth_weekday',
        closingOrdinal: 4,
        closingWeekday: 4, // Thursday
        dueOffsetDays: 13,
      },
      2026,
      12,
    );

    expect(closingDate?.getMonth()).toBe(10); // November
    expect(closingDate?.getDate()).toBe(26);
    expect(dueDate.getFullYear()).toBe(2026);
    expect(dueDate.getMonth()).toBe(11); // December
    expect(dueDate.getDate()).toBe(9);
  });

  it('supports penultimate (-2) weekday ordinal across 4-week and 5-week months', () => {
    const nov = resolveCardDatesForMonth(
      {
        dueDay: 1,
        closingDay: null,
        closingRuleType: 'nth_weekday',
        closingOrdinal: -2,
        closingWeekday: 4, // Thursday
        dueOffsetDays: 0,
      },
      2026,
      11,
    );
    const dec = resolveCardDatesForMonth(
      {
        dueDay: 1,
        closingDay: null,
        closingRuleType: 'nth_weekday',
        closingOrdinal: -2,
        closingWeekday: 4, // Thursday
        dueOffsetDays: 0,
      },
      2026,
      12,
    );
    // Nov 2026 has 4 Thursdays -> penultimate is 3rd Thursday (Nov 19)
    expect(nov.closingDate?.getDate()).toBe(19);
    // Dec 2026 has 5 Thursdays -> penultimate is 4th Thursday (Dec 24)
    expect(dec.closingDate?.getDate()).toBe(24);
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

describe('isPayDateBetweenClosingAndDue', () => {
  it('matches pay dates between closing and due even across month boundary', () => {
    const bnaVisa = { dueDay: 5, closingDay: 24, closingRuleType: 'fixed_day' as const };
    expect(isPayDateBetweenClosingAndDue(bnaVisa, 1, 2026, 12)).toBe(true);
    expect(isPayDateBetweenClosingAndDue(bnaVisa, 25, 2026, 12)).toBe(true);
    expect(isPayDateBetweenClosingAndDue(bnaVisa, 15, 2026, 12)).toBe(false);
  });
});

describe('resolveFixedExpenseValue', () => {
  it('propagates edited fixed expense values forward until next edit', () => {
    const history = [
      { effectiveYear: 2026, effectiveMonth: 10, amount: 500000, source: 'manual' as const },
      { effectiveYear: 2026, effectiveMonth: 12, amount: 583600, source: 'manual' as const },
    ];
    expect(resolveFixedExpenseValue(history, 2026, 9)).toBeNull();
    expect(resolveFixedExpenseValue(history, 2026, 11)?.amount).toBe(500000);
    expect(resolveFixedExpenseValue(history, 2026, 12)?.amount).toBe(583600);
    expect(resolveFixedExpenseValue(history, 2027, 2)?.amount).toBe(583600);
  });
});

describe('estimateIndexedAdjustment', () => {
  it('compounds average monthly rate over periodMonths', () => {
    // 3% avg monthly over 4 months -> 100000 * 1.03^4 = 112550.88
    expect(estimateIndexedAdjustment(100000, 4, [2.8, 3.0, 3.2])).toBeCloseTo(112550.88, 2);
  });
});

describe('calculateFullSalarySummary', () => {
  it('adds income items to toInvoice and side jobs only to grandTotal', () => {
    const res = calculateFullSalarySummary(
      100,
      7500,
      [
        { mode: 'fixed', value: 64000 },
        { mode: 'percent', value: 10 },
      ],
      120000,
    );
    expect(res.basePay).toBe(750000);
    expect(res.itemsTotal).toBe(139000);
    expect(res.toInvoice).toBe(889000);
    expect(res.grandTotal).toBe(1009000);
  });
});

describe('calculateHoursFromTimes & getWorkingDaysInMonth', () => {
  it('computes 07:00 to 17:00 as 10 hours', () => {
    expect(calculateHoursFromTimes('07:00', '17:00')).toBe(10);
    expect(calculateHoursFromTimes('08:30', '17:00')).toBe(8.5);
  });

  it('excludes weekends and configured holidays from working days', () => {
    // Dec 2026: 25 is Friday (Christmas), 8 is Tuesday (Immaculate Conception)
    const days = getWorkingDaysInMonth(2026, 12, [8, 25]);
    expect(days).not.toContain(5); // Saturday
    expect(days).not.toContain(6); // Sunday
    expect(days).not.toContain(8); // Holiday
    expect(days).not.toContain(25); // Holiday
    expect(days).toContain(1);
    expect(days.length).toBe(21);
  });

  it('maps days into biweekly and weekly periods', () => {
    expect(getPeriodIndexForDay(15, 'biweekly')).toBe(1);
    expect(getPeriodIndexForDay(16, 'biweekly')).toBe(2);
    expect(getPeriodIndexForDay(8, 'weekly')).toBe(2);
    expect(getPeriodIndexForDay(20, 'monthly')).toBe(1);
  });
});

describe('isFixedPlanActiveInMonth & resolveFixedAmountForMonth', () => {
  it('activates fixed plans from startYear/startMonth until endedAtKey (exclusive)', () => {
    const plan = {
      kind: 'fixed' as const,
      startYear: 2026,
      startMonth: 12,
      endedAtKey: '2027-03',
    };
    expect(isFixedPlanActiveInMonth(plan, 2026, 11)).toBe(false);
    expect(isFixedPlanActiveInMonth(plan, 2026, 12)).toBe(true);
    expect(isFixedPlanActiveInMonth(plan, 2027, 2)).toBe(true);
    expect(isFixedPlanActiveInMonth(plan, 2027, 3)).toBe(false);
    expect(isFixedPlanActiveInMonth(plan, 2027, 4)).toBe(false);
  });

  it('compounds selected index every indexPeriodMonths from base month', () => {
    const plan = {
      installmentAmount: 100000,
      startYear: 2026,
      startMonth: 12,
      indexType: 'ipc' as const,
      indexPeriodMonths: 4,
    };
    const rates = [
      { indexName: 'ipc' as const, year: 2026, month: 12, value: 2 },
      { indexName: 'ipc' as const, year: 2027, month: 1, value: 2 },
      { indexName: 'ipc' as const, year: 2027, month: 2, value: 2 },
      { indexName: 'ipc' as const, year: 2027, month: 3, value: 2 },
    ];
    // Months 0..3 after start: no adjustment yet
    expect(resolveFixedAmountForMonth(plan, [], rates, 2026, 12)).toBe(100000);
    expect(resolveFixedAmountForMonth(plan, [], rates, 2027, 3)).toBe(100000);
    // Month 4 after start (2027-04): 1 period of 4 months at 2% -> 100000 * 1.02^4 = 108243.22
    expect(resolveFixedAmountForMonth(plan, [], rates, 2027, 4)).toBe(108243.22);
    // Month 5..7 after start: still 1 period
    expect(resolveFixedAmountForMonth(plan, [], rates, 2027, 5)).toBe(108243.22);
  });
});

describe('getPreviousYearMonth & isSideJobEntryInMonth', () => {
  it('wraps January back to December of previous year for monthly salary arrears', () => {
    expect(getPreviousYearMonth(2026, 12)).toEqual({ year: 2026, month: 11 });
    expect(getPreviousYearMonth(2027, 1)).toEqual({ year: 2026, month: 12 });
  });

  it('filters side job entries by collectedAt or entryDate month', () => {
    expect(isSideJobEntryInMonth('2026-12-05', null, '2026-12')).toBe(true);
    expect(isSideJobEntryInMonth('2026-11-28', '2026-12-02T10:00:00Z', '2026-12')).toBe(true);
    expect(isSideJobEntryInMonth('2026-11-28', null, '2026-12')).toBe(false);
  });

  it('assigns card purchases after closing date to the next billing month', () => {
    const mpCard = {
      dueDay: 17,
      closingDay: 8,
      closingRuleType: 'fixed_day' as const,
      closingOrdinal: null,
      closingWeekday: null,
      dueOffsetDays: null,
    };
    expect(resolveBillingStartMonth(mpCard, '2026-12-04', 2026, 12)).toEqual({
      year: 2026,
      month: 12,
    });
    expect(resolveBillingStartMonth(mpCard, '2026-12-15', 2026, 12)).toEqual({
      year: 2027,
      month: 1,
    });

    const wrapCard = {
      dueDay: 10,
      closingDay: 28,
      closingRuleType: 'fixed_day' as const,
      closingOrdinal: null,
      closingWeekday: null,
      dueOffsetDays: null,
    };
    expect(resolveBillingStartMonth(wrapCard, '2026-11-27', 2026, 12)).toEqual({
      year: 2026,
      month: 12,
    });
    expect(resolveBillingStartMonth(wrapCard, '2026-11-29', 2026, 12)).toEqual({
      year: 2027,
      month: 1,
    });
  });
});
