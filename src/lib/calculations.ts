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

export function sortCardsByDueDate<T extends { dueDay: number; name: string }>(cards: T[]): T[] {
  return [...cards].sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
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
