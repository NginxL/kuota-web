import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  History,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { es } from '../i18n/es';
import {
  calculateHoursFromTimes,
  formatCurrency,
  getPeriodIndexForDay,
  getWorkingDaysInMonth,
  type PayPeriodType,
} from '../lib/calculations';
import {
  fetchMonotributoCategories,
  getDefaultArgentinaHolidays,
  getMonthKey,
  type IncomeItemRecord,
  type MonotributoCategory,
  type SalaryMonthSnapshot,
  type SalaryPeriodSettlement,
  type SideJobEntryRecord,
  type SideJobRecord,
  type WorkEntryRecord,
} from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface SalaryViewProps {
  year: number;
  month: number;
  accent: AccentTheme;
  currency: string;
  currencyFormat: string;
  payPeriod: PayPeriodType;
  hourlyRate: number;
  defaultStartTime: string;
  defaultEndTime: string;
  onChangePayPeriod: (p: PayPeriodType) => void;
  onChangeHourlyRate: (rate: number) => void;
  onChangeDefaultTimes: (start: string, end: string) => void;
  workEntries: WorkEntryRecord[];
  holidays: number[];
  periodSettlements: SalaryPeriodSettlement[];
  salaryHistory: Record<string, SalaryMonthSnapshot>;
  incomeItems: IncomeItemRecord[];
  sideJobs: SideJobRecord[];
  sideJobEntries: SideJobEntryRecord[];
  onSetMonthWorkEntries: (entries: WorkEntryRecord[]) => void;
  onToggleHoliday: (day: number) => void;
  onUpdatePeriodSettlement: (
    periodIndex: number,
    patch: Partial<SalaryPeriodSettlement>,
  ) => void;
  onInvoicePeriod: (periodIndex: number, finalAmount: number) => Promise<void>;
  onCollectExtras: (periodIndex: number) => void;
  onAddIncomeItem: (item: Omit<IncomeItemRecord, 'id'>) => void;
  onDeleteIncomeItem: (id: string) => void;
  onAddSideJob: (job: Omit<SideJobRecord, 'id'>) => void;
  onAddSideJobEntry: (entry: Omit<SideJobEntryRecord, 'id'>) => void;
  onNavigateMonth: (year: number, month: number) => void;
}

const WEEKDAYS_MON_FIRST = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function SalaryView({
  year,
  month,
  accent,
  currency,
  currencyFormat,
  payPeriod,
  hourlyRate,
  defaultStartTime,
  defaultEndTime,
  onChangePayPeriod,
  onChangeHourlyRate,
  onChangeDefaultTimes,
  workEntries,
  holidays,
  periodSettlements,
  salaryHistory,
  incomeItems,
  sideJobs,
  sideJobEntries,
  onSetMonthWorkEntries,
  onToggleHoliday,
  onUpdatePeriodSettlement,
  onInvoicePeriod,
  onCollectExtras,
  onAddIncomeItem,
  onDeleteIncomeItem,
  onAddSideJob,
  onAddSideJobEntry,
  onNavigateMonth,
}: SalaryViewProps) {
  const fmt = (v: number) => formatCurrency(v, currency, currencyFormat);
  const now = new Date();
  const currentKey = getMonthKey(now.getFullYear(), now.getMonth() + 1);
  const viewingKey = getMonthKey(year, month);
  const isFutureMonth =
    year * 12 + month > now.getFullYear() * 12 + (now.getMonth() + 1);
  const isHistoricalClosed = Boolean(salaryHistory[viewingKey]);

  // Simulation local state for future months so edits don't overwrite real config/history
  const [simEntries, setSimEntries] = useState<WorkEntryRecord[] | null>(null);
  const [simHolidays, setSimHolidays] = useState<number[] | null>(null);
  const [simRates, setSimRates] = useState<Record<number, number>>({});

  useEffect(() => {
    if (isFutureMonth) {
      const defHols = holidays.length > 0 ? holidays : getDefaultArgentinaHolidays(month);
      setSimHolidays(defHols);
      if (workEntries.length === 0) {
        const hrs = calculateHoursFromTimes(defaultStartTime, defaultEndTime) || 10;
        const wDays = getWorkingDaysInMonth(year, month, defHols);
        setSimEntries(
          wDays.map((d) => ({
            id: `sim-${viewingKey}-${d}`,
            day: d,
            inTime: defaultStartTime,
            outTime: defaultEndTime,
            hours: hrs,
            notes: '',
          })),
        );
      } else {
        setSimEntries(workEntries);
      }
      setSimRates({});
    } else {
      setSimEntries(null);
      setSimHolidays(null);
      setSimRates({});
    }
  }, [isFutureMonth, viewingKey, year, month, defaultStartTime, defaultEndTime, holidays, workEntries]);

  const activeEntries = isFutureMonth && simEntries ? simEntries : workEntries;
  const activeHolidays = isFutureMonth && simHolidays ? simHolidays : holidays;

  // Selected day for inline editor
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [dayIn, setDayIn] = useState(defaultStartTime);
  const [dayOut, setDayOut] = useState(defaultEndTime);
  const [dayHours, setDayHours] = useState('10');
  const [dayNotes, setDayNotes] = useState('');

  // Inline additional item state per period
  const [addingItemPeriod, setAddingItemPeriod] = useState<number | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemMode, setNewItemMode] = useState<'fixed' | 'percent'>('fixed');
  const [newItemVal, setNewItemVal] = useState('');

  // Monotributo lookup
  const [monoCats, setMonoCats] = useState<MonotributoCategory[]>([]);
  const [monoMsg, setMonoMsg] = useState<string | null>(null);

  // Side jobs compact form
  const [jobName, setJobName] = useState('');
  const [entryJobId, setEntryJobId] = useState(sideJobs[0]?.id ?? '');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryNotes, setEntryNotes] = useState('');

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDowMonFirst = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  const periodCount = payPeriod === 'monthly' ? 1 : payPeriod === 'biweekly' ? 2 : Math.ceil(daysInMonth / 7);

  const periodRows = useMemo(() => {
    return Array.from({ length: periodCount }, (_, idx) => {
      const pIdx = idx + 1;
      const settlement = periodSettlements.find((s) => s.periodIndex === pIdx) ?? {
        periodIndex: pIdx,
        hourlyRate,
        extrasAmount: 0,
        invoiced: false,
        invoicedAmount: null,
        invoicedAt: null,
        extrasCollected: false,
        extrasCollectedAt: null,
      };
      const effectiveRate =
        isFutureMonth && simRates[pIdx] !== undefined ? simRates[pIdx] : settlement.hourlyRate;
      const pEntries = activeEntries.filter((e) => getPeriodIndexForDay(e.day, payPeriod) === pIdx);
      const hours = pEntries.reduce((acc, e) => acc + e.hours, 0);
      const basePay = hours * effectiveRate;
      const items = incomeItems.filter((ii) =>
        payPeriod === 'monthly' ? true : ii.quincena === pIdx || (pIdx > 2 && ii.quincena === 1),
      );
      const itemsTotal = items.reduce(
        (acc, ii) => acc + (ii.mode === 'fixed' ? ii.value : (basePay * ii.value) / 100),
        0,
      );
      const totalToInvoice = basePay + itemsTotal;
      const label =
        payPeriod === 'monthly'
          ? 'Mes completo'
          : payPeriod === 'biweekly'
            ? pIdx === 1
              ? '1ª Quincena (1–15)'
              : '2ª Quincena (16–fin)'
            : `Semana ${pIdx}`;

      return {
        pIdx,
        label,
        settlement,
        effectiveRate,
        hours,
        basePay,
        items,
        itemsTotal,
        totalToInvoice,
      };
    });
  }, [periodCount, periodSettlements, hourlyRate, isFutureMonth, simRates, activeEntries, payPeriod, incomeItems]);

  const totalWalletFromSalary = periodRows.reduce(
    (acc, r) =>
      acc +
      (r.settlement.invoiced ? (r.settlement.invoicedAmount ?? r.totalToInvoice) : 0) +
      (r.settlement.extrasCollected ? r.settlement.extrasAmount : 0),
    0,
  );

  const openDayEditor = (day: number) => {
    const existing = activeEntries.find((e) => e.day === day);
    setSelectedDay(day);
    if (existing) {
      setDayIn(existing.inTime);
      setDayOut(existing.outTime);
      setDayHours(String(existing.hours));
      setDayNotes(existing.notes);
    } else {
      setDayIn(defaultStartTime);
      setDayOut(defaultEndTime);
      setDayHours(String(calculateHoursFromTimes(defaultStartTime, defaultEndTime) || 10));
      setDayNotes('');
    }
  };

  const saveDayEntry = () => {
    if (selectedDay === null) return;
    const hrs = Number(dayHours) || 0;
    const nextEntry: WorkEntryRecord = {
      id: `w-${viewingKey}-${selectedDay}`,
      day: selectedDay,
      inTime: dayIn,
      outTime: dayOut,
      hours: hrs,
      notes: dayNotes.trim(),
    };
    const nextList = [...activeEntries.filter((e) => e.day !== selectedDay), nextEntry].sort(
      (a, b) => a.day - b.day,
    );
    if (isFutureMonth) {
      setSimEntries(nextList);
    } else {
      onSetMonthWorkEntries(nextList);
    }
    setSelectedDay(null);
  };

  const removeDayEntry = (day: number) => {
    const nextList = activeEntries.filter((e) => e.day !== day);
    if (isFutureMonth) {
      setSimEntries(nextList);
    } else {
      onSetMonthWorkEntries(nextList);
    }
    setSelectedDay(null);
  };

  const handleLoadWorkingDays = () => {
    const hrs = calculateHoursFromTimes(defaultStartTime, defaultEndTime) || 10;
    const wDays = getWorkingDaysInMonth(year, month, activeHolidays);
    const nextList: WorkEntryRecord[] = wDays.map((d) => {
      const prev = activeEntries.find((e) => e.day === d);
      return (
        prev ?? {
          id: `w-${viewingKey}-${d}`,
          day: d,
          inTime: defaultStartTime,
          outTime: defaultEndTime,
          hours: hrs,
          notes: '',
        }
      );
    });
    if (isFutureMonth) {
      setSimEntries(nextList);
    } else {
      onSetMonthWorkEntries(nextList);
    }
  };

  const handleToggleHolidayClick = (day: number) => {
    if (isFutureMonth) {
      const current = simHolidays ?? [];
      const exists = current.includes(day);
      const nextHols = exists ? current.filter((d) => d !== day) : [...current, day];
      setSimHolidays(nextHols);
      if (!exists) {
        setSimEntries((prev) => (prev ? prev.filter((e) => e.day !== day) : prev));
      }
    } else {
      onToggleHoliday(day);
    }
  };

  const handleFetchMono = async () => {
    const cats = await fetchMonotributoCategories();
    if (cats.length === 0) {
      setMonoMsg(es.salary.monotributoError);
    } else {
      setMonoCats(cats);
      setMonoMsg(es.salary.monotributoLoaded);
    }
  };

  const handleAddInlineItem = (pIdx: number, e: FormEvent) => {
    e.preventDefault();
    const val = Number(newItemVal);
    if (!newItemName.trim() || !Number.isFinite(val)) return;
    onAddIncomeItem({
      name: newItemName.trim(),
      mode: newItemMode,
      value: val,
      isDefault: false,
      quincena: pIdx === 2 ? 2 : 1,
    });
    setNewItemName('');
    setNewItemVal('');
    setAddingItemPeriod(null);
  };

  const nextMonthDate = new Date(year, month, 1);

  return (
    <div className="space-y-5">
      {/* Encabezado + Parámetros visibles */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold text-white">{es.salary.title}</h1>
            {isFutureMonth ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] text-amber-300">
                <Sparkles className="h-3 w-3" />
                Simulación · no modifica el histórico
              </span>
            ) : isHistoricalClosed ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-300">
                <History className="h-3 w-3" />
                Guardado en histórico
              </span>
            ) : (
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#94A3B8]">
                {currentKey === viewingKey ? 'Mes en curso' : 'Histórico editable'}
              </span>
            )}
          </div>
          <p className="text-sm text-[#94A3B8]">
            Calendario de horas, feriados configurables y liquidación por período.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadWorkingDays}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Cargar días hábiles ({defaultStartTime}–{defaultEndTime})
          </button>
          <button
            type="button"
            onClick={handleFetchMono}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            {es.salary.fetchMonotributo}
          </button>
        </div>
      </div>

      {/* Barra de configuración de sueldo */}
      <div className="grid gap-3 rounded-xl border border-white/10 bg-[#171B24] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="block text-[11px] text-[#94A3B8]">{es.salary.payPeriodLabel}</label>
          <select
            value={payPeriod}
            onChange={(e) => onChangePayPeriod(e.target.value as PayPeriodType)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1.5 text-xs text-white"
          >
            <option value="biweekly">{es.salary.periods.biweekly}</option>
            <option value="weekly">{es.salary.periods.weekly}</option>
            <option value="monthly">{es.salary.periods.monthly}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-[#94A3B8]">Precio hora base</label>
          <input
            type="number"
            value={hourlyRate}
            onChange={(e) => onChangeHourlyRate(Number(e.target.value) || 0)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1.5 text-xs text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] text-[#94A3B8]">Horario habitual</label>
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="time"
              value={defaultStartTime}
              onChange={(e) => onChangeDefaultTimes(e.target.value, defaultEndTime)}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
            />
            <span className="text-xs text-[#64748B]">a</span>
            <input
              type="time"
              value={defaultEndTime}
              onChange={(e) => onChangeDefaultTimes(defaultStartTime, e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[#94A3B8]">Feriados del mes</label>
          <p className="mt-1.5 text-xs text-white">
            {activeHolidays.length > 0
              ? activeHolidays.sort((a, b) => a - b).join(', ')
              : 'Ninguno (clic en un día para marcar)'}
          </p>
        </div>

        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
            <Wallet className="h-3.5 w-3.5" />
            En billetera este mes
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white">{fmt(totalWalletFromSalary)}</p>
        </div>
      </div>

      {monoMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#171B24] px-4 py-2 text-xs text-amber-300">
          <span>{monoMsg}</span>
          {monoCats.length > 0 && (
            <select
              onChange={(e) => {
                const cat = monoCats.find((c) => c.categoria === e.target.value);
                if (cat) {
                  onAddIncomeItem({
                    name: `Monotributo Cat. ${cat.categoria}`,
                    mode: 'fixed',
                    value: cat.total,
                    isDefault: true,
                    quincena: 1,
                  });
                }
              }}
              className="rounded border border-white/15 bg-[#0F1218] px-2 py-1 text-xs text-white"
            >
              <option value="">Aplicar categoría...</option>
              {monoCats.map((c) => (
                <option key={c.categoria} value={c.categoria}>
                  Cat. {c.categoria} — {fmt(c.total)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Cuerpo principal: Calendario (izq) + Tablita de suma (der) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Calendario Excel */}
        <section className="lg:col-span-7 rounded-xl border border-white/10 bg-[#171B24] p-4 space-y-3">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[#94A3B8]">
            {WEEKDAYS_MON_FIRST.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDowMonFirst }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 rounded-lg bg-[#0F1218]/40" />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const dow = new Date(year, month - 1, day).getDay();
              const isWeekend = dow === 0 || dow === 6;
              const isHoliday = activeHolidays.includes(day);
              const entry = activeEntries.find((e) => e.day === day);
              const pIdx = getPeriodIndexForDay(day, payPeriod);
              const isSelected = selectedDay === day;

              return (
                <div
                  key={day}
                  onClick={() => openDayEditor(day)}
                  className={`group relative flex h-20 cursor-pointer flex-col justify-between rounded-lg border p-1.5 transition ${
                    isSelected
                      ? 'border-white bg-white/10'
                      : isHoliday
                        ? 'border-rose-500/30 bg-rose-950/20'
                        : entry
                          ? 'border-white/15 bg-[#0F1218] hover:border-white/30'
                          : isWeekend
                            ? 'border-white/5 bg-[#0F1218]/40 opacity-60'
                            : 'border-white/10 bg-[#0F1218]/80 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${isHoliday ? 'text-rose-300' : 'text-white'}`}>
                      {day}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="rounded bg-white/5 px-1 text-[9px] text-[#64748B]">
                        {payPeriod === 'biweekly' ? `Q${pIdx}` : payPeriod === 'weekly' ? `S${pIdx}` : 'M'}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleToggleHolidayClick(day);
                        }}
                        title={isHoliday ? 'Quitar feriado' : 'Marcar feriado'}
                        className={`rounded px-1 text-[9px] ${
                          isHoliday
                            ? 'bg-rose-500/30 text-rose-200'
                            : 'opacity-0 group-hover:opacity-100 bg-white/10 text-[#94A3B8]'
                        }`}
                      >
                        F
                      </button>
                    </div>
                  </div>

                  {isHoliday ? (
                    <span className="text-[10px] font-medium text-rose-300">Feriado</span>
                  ) : entry ? (
                    <div>
                      <p className="text-sm font-bold leading-tight text-emerald-400">{entry.hours}h</p>
                      <p className="truncate text-[9px] text-[#94A3B8]">
                        {entry.inTime}–{entry.outTime}
                      </p>
                    </div>
                  ) : (
                    <span className="text-[10px] text-[#475569]">—</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Editor rápido del día seleccionado */}
          {selectedDay !== null && (
            <div className="rounded-lg border border-white/15 bg-[#0F1218] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  Día {selectedDay} de {es.app.monthNames[month - 1]}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleHolidayClick(selectedDay)}
                    className="rounded border border-rose-500/30 px-2 py-0.5 text-[11px] text-rose-300"
                  >
                    {activeHolidays.includes(selectedDay) ? 'Quitar feriado' : 'Marcar feriado'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDayEntry(selectedDay)}
                    className="text-rose-400 hover:text-rose-300"
                    title="Borrar horas del día"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="time"
                  value={dayIn}
                  onChange={(e) => {
                    setDayIn(e.target.value);
                    setDayHours(String(calculateHoursFromTimes(e.target.value, dayOut)));
                  }}
                  className="rounded border border-white/10 bg-[#171B24] px-2 py-1 text-xs text-white"
                />
                <input
                  type="time"
                  value={dayOut}
                  onChange={(e) => {
                    setDayOut(e.target.value);
                    setDayHours(String(calculateHoursFromTimes(dayIn, e.target.value)));
                  }}
                  className="rounded border border-white/10 bg-[#171B24] px-2 py-1 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.5"
                  value={dayHours}
                  onChange={(e) => setDayHours(e.target.value)}
                  className="rounded border border-white/10 bg-[#171B24] px-2 py-1 text-xs text-white"
                />
                <input
                  value={dayNotes}
                  onChange={(e) => setDayNotes(e.target.value)}
                  placeholder="Nota..."
                  className="rounded border border-white/10 bg-[#171B24] px-2 py-1 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="rounded px-2.5 py-1 text-xs text-[#94A3B8]"
                >
                  {es.app.cancel}
                </button>
                <button
                  type="button"
                  onClick={saveDayEntry}
                  className="rounded px-3 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: accent.hex }}
                >
                  {es.app.save}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Tablita de Suma / Liquidación Final al costado */}
        <aside className="lg:col-span-5 space-y-4">
          {periodRows.map((row) => (
            <div
              key={row.pIdx}
              className="rounded-xl border border-white/10 bg-[#171B24] p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h2 className="text-sm font-semibold text-white">{row.label}</h2>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#94A3B8]">$/h:</span>
                  <input
                    type="number"
                    value={row.effectiveRate}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      if (isFutureMonth) {
                        setSimRates((prev) => ({ ...prev, [row.pIdx]: val }));
                      } else {
                        onUpdatePeriodSettlement(row.pIdx, { hourlyRate: val });
                      }
                    }}
                    className="w-24 rounded border border-white/10 bg-[#0F1218] px-2 py-0.5 text-right text-xs text-white"
                  />
                </div>
              </div>

              {/* Tabla de suma */}
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#E2E8F0]">
                  <span>
                    <Clock className="mr-1 inline h-3 w-3 text-[#94A3B8]" />
                    {row.hours} hs × {fmt(row.effectiveRate)}
                  </span>
                  <span className="font-mono font-medium">{fmt(row.basePay)}</span>
                </div>

                {row.items.map((ii) => {
                  const val = ii.mode === 'fixed' ? ii.value : (row.basePay * ii.value) / 100;
                  return (
                    <div key={ii.id} className="flex items-center justify-between text-[#CBD5E1]">
                      <div className="flex items-center gap-1.5">
                        <span>
                          + {ii.name} {ii.mode === 'percent' ? `(${ii.value}%)` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteIncomeItem(ii.id)}
                          className="text-rose-400/70 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono">{fmt(val)}</span>
                    </div>
                  );
                })}

                {addingItemPeriod === row.pIdx ? (
                  <form onSubmit={(e) => handleAddInlineItem(row.pIdx, e)} className="flex gap-1 pt-1">
                    <input
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="Concepto"
                      className="flex-1 rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
                    />
                    <select
                      value={newItemMode}
                      onChange={(e) => setNewItemMode(e.target.value as 'fixed' | 'percent')}
                      className="rounded border border-white/10 bg-[#0F1218] px-1.5 py-1 text-xs text-white"
                    >
                      <option value="fixed">$</option>
                      <option value="percent">%</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      value={newItemVal}
                      onChange={(e) => setNewItemVal(e.target.value)}
                      placeholder="0"
                      className="w-20 rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded px-2 py-1 text-xs font-medium text-white"
                      style={{ backgroundColor: accent.hex }}
                    >
                      OK
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingItemPeriod(row.pIdx)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white"
                  >
                    <Plus className="h-3 w-3" /> Agregar adicional a {row.label}
                  </button>
                )}

                <div className="border-t border-white/10 pt-2 flex items-center justify-between text-sm font-semibold text-white">
                  <span>Total a facturar</span>
                  <span className="font-mono">{fmt(row.totalToInvoice)}</span>
                </div>
              </div>

              {/* Botón Facturado */}
              {!isFutureMonth && (
                <button
                  type="button"
                  onClick={() => onInvoicePeriod(row.pIdx, row.totalToInvoice)}
                  className={`w-full flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                    row.settlement.invoiced
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'text-white'
                  }`}
                  style={!row.settlement.invoiced ? { backgroundColor: accent.hex } : undefined}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {row.settlement.invoiced
                    ? `Facturado (${fmt(row.settlement.invoicedAmount ?? row.totalToInvoice)})`
                    : `Facturar ${fmt(row.totalToInvoice)}`}
                </button>
              )}

              {/* Extras + Botón Cobrado */}
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#94A3B8]">Extras:</span>
                  <input
                    type="number"
                    value={row.settlement.extrasAmount}
                    onChange={(e) =>
                      onUpdatePeriodSettlement(row.pIdx, { extrasAmount: Number(e.target.value) || 0 })
                    }
                    className="w-24 rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-right text-xs text-white"
                  />
                </div>
                {!isFutureMonth && (
                  <button
                    type="button"
                    onClick={() => onCollectExtras(row.pIdx)}
                    className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                      row.settlement.extrasCollected
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                    }`}
                  >
                    {row.settlement.extrasCollected ? 'Cobrado ✓' : 'Marcar Cobrado'}
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Acceso rápido al mes siguiente si ya se facturó al menos un período */}
          {!isFutureMonth && periodRows.some((r) => r.settlement.invoiced) && (
            <button
              type="button"
              onClick={() =>
                onNavigateMonth(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1)
              }
              className="w-full rounded-xl border border-sky-500/30 bg-sky-500/10 py-2.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
            >
              Ver proyección de {es.app.monthNames[nextMonthDate.getMonth()]} →
            </button>
          )}
        </aside>
      </div>

      {/* Trabajos aparte (no suman a facturación) + Histórico */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#171B24] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">{es.salary.sideJobsTitle}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!jobName.trim()) return;
              onAddSideJob({ name: jobName.trim(), client: '', rateType: 'fixed', defaultRate: 0 });
              setJobName('');
            }}
            className="flex gap-2"
          >
            <input
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="Nuevo trabajo / cliente..."
              className="flex-1 rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white"
            >
              {es.salary.addSideJob}
            </button>
          </form>

          {sideJobs.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(entryAmount);
                const target = entryJobId || sideJobs[0].id;
                if (!target || !Number.isFinite(amt)) return;
                onAddSideJobEntry({
                  sideJobId: target,
                  entryDate: new Date().toISOString().slice(0, 10),
                  hours: 0,
                  amount: amt,
                  notes: entryNotes,
                });
                setEntryAmount('');
                setEntryNotes('');
              }}
              className="grid grid-cols-4 gap-2"
            >
              <select
                value={entryJobId || sideJobs[0]?.id}
                onChange={(e) => setEntryJobId(e.target.value)}
                className="rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
              >
                {sideJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="Monto"
                className="rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
              />
              <input
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
                placeholder="Nota"
                className="rounded border border-white/10 bg-[#0F1218] px-2 py-1 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded px-2 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                + Cobrar
              </button>
            </form>
          )}

          <div className="space-y-1.5 text-xs">
            {sideJobEntries.map((e) => {
              const job = sideJobs.find((j) => j.id === e.sideJobId);
              return (
                <div key={e.id} className="flex justify-between rounded bg-[#0F1218] px-3 py-1.5">
                  <span className="text-white">
                    {job?.name ?? 'Trabajo'} {e.notes ? `· ${e.notes}` : ''}
                  </span>
                  <span className="font-semibold text-emerald-400">{fmt(e.amount)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-white/10 bg-[#171B24] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">Histórico de facturaciones</h2>
          {Object.keys(salaryHistory).length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Todavía no hay períodos facturados guardados en el histórico.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {Object.values(salaryHistory)
                .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
                .map((snap) => (
                  <div
                    key={snap.monthKey}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-white">{snap.monthKey}</p>
                      <p className="text-[11px] text-[#64748B]">{snap.totalHours} hs facturadas</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-400">{fmt(snap.totalInvoiced)}</p>
                      {snap.totalExtrasCollected > 0 && (
                        <p className="text-[11px] text-sky-300">
                          + {fmt(snap.totalExtrasCollected)} extras
                        </p>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
