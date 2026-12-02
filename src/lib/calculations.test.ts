import { describe, expect, it } from 'vitest';
import {
  calculateExpectedRemainder,
  calculateWorkMonthSummary,
  sortCardsByDueDate,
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
      { id: '1', name: 'mp', dueDay: 17 },
      { id: '2', name: 'bna visa', dueDay: 5 },
      { id: '3', name: 'Alquiler', dueDay: 1 },
      { id: '4', name: 'bna master', dueDay: 5 },
    ]);

    expect(sorted.map((c) => c.name)).toEqual(['Alquiler', 'bna master', 'bna visa', 'mp']);
  });
});

describe('calculateExpectedRemainder', () => {
  it('computes expected remainder from salary, previous remainder, and total expenses', () => {
    expect(calculateExpectedRemainder(1235000, 350000, 1319969.09)).toBeCloseTo(265030.91, 2);
  });
});
