import { useState, type FormEvent } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { es } from '../i18n/es';
import { calculateFullSalarySummary, formatCurrency, type PayPeriodType } from '../lib/calculations';
import {
  fetchMonotributoCategories,
  type IncomeItemRecord,
  type MonotributoCategory,
  type SideJobEntryRecord,
  type SideJobRecord,
  type WorkEntryRecord,
} from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface SalaryViewProps {
  accent: AccentTheme;
  currency: string;
  currencyFormat: string;
  payPeriod: PayPeriodType;
  hourlyRate: number;
  onChangePayPeriod: (p: PayPeriodType) => void;
  onChangeHourlyRate: (rate: number) => void;
  workEntries: WorkEntryRecord[];
  onAddWorkEntry: (entry: Omit<WorkEntryRecord, 'id'>) => void;
  onDeleteWorkEntry: (id: string) => void;
  incomeItems: IncomeItemRecord[];
  onAddIncomeItem: (item: Omit<IncomeItemRecord, 'id'>) => void;
  onDeleteIncomeItem: (id: string) => void;
  sideJobs: SideJobRecord[];
  sideJobEntries: SideJobEntryRecord[];
  onAddSideJob: (job: Omit<SideJobRecord, 'id'>) => void;
  onAddSideJobEntry: (entry: Omit<SideJobEntryRecord, 'id'>) => void;
}

export function SalaryView({
  accent,
  currency,
  currencyFormat,
  payPeriod,
  hourlyRate,
  onChangePayPeriod,
  onChangeHourlyRate,
  workEntries,
  onAddWorkEntry,
  onDeleteWorkEntry,
  incomeItems,
  onAddIncomeItem,
  onDeleteIncomeItem,
  sideJobs,
  sideJobEntries,
  onAddSideJob,
  onAddSideJobEntry,
}: SalaryViewProps) {
  const fmt = (v: number) => formatCurrency(v, currency, currencyFormat);

  // Work entry form
  const [day, setDay] = useState('1');
  const [inTime, setInTime] = useState('08:00');
  const [outTime, setOutTime] = useState('17:00');
  const [hours, setHours] = useState('9');
  const [notes, setNotes] = useState('');

  // Income item form
  const [itemName, setItemName] = useState('');
  const [itemMode, setItemMode] = useState<'fixed' | 'percent'>('fixed');
  const [itemValue, setItemValue] = useState('');
  const [monoCats, setMonoCats] = useState<MonotributoCategory[]>([]);
  const [monoStatus, setMonoStatus] = useState<string | null>(null);

  // Side job form
  const [jobName, setJobName] = useState('');
  const [jobClient, setJobClient] = useState('');
  const [jobRateType, setJobRateType] = useState<'fixed' | 'hourly'>('fixed');
  const [jobRate, setJobRate] = useState('');
  const [entryJobId, setEntryJobId] = useState(sideJobs[0]?.id ?? '');
  const [entryHours, setEntryHours] = useState('1');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryNotes, setEntryNotes] = useState('');

  const totalHours = workEntries.reduce((acc, w) => acc + w.hours, 0);
  const sideJobsTotal = sideJobEntries.reduce((acc, e) => acc + e.amount, 0);
  const summary = calculateFullSalarySummary(totalHours, hourlyRate, incomeItems, sideJobsTotal);

  const handleWorkSubmit = (e: FormEvent) => {
    e.preventDefault();
    const d = Number(day);
    const h = Number(hours);
    if (!Number.isInteger(d) || d < 1 || d > 31 || !Number.isFinite(h)) return;
    onAddWorkEntry({ day: d, inTime, outTime, hours: h, notes });
    setNotes('');
  };

  const handleItemSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(itemValue);
    if (!itemName.trim() || !Number.isFinite(v)) return;
    onAddIncomeItem({ name: itemName.trim(), mode: itemMode, value: v, isDefault: false, quincena: 1 });
    setItemName('');
    setItemValue('');
  };

  const handleFetchMono = async () => {
    const cats = await fetchMonotributoCategories();
    if (cats.length === 0) {
      setMonoStatus(es.salary.monotributoError);
    } else {
      setMonoCats(cats);
      setMonoStatus(es.salary.monotributoLoaded);
    }
  };

  const handleAddJob = (e: FormEvent) => {
    e.preventDefault();
    const r = Number(jobRate) || 0;
    if (!jobName.trim()) return;
    onAddSideJob({ name: jobName.trim(), client: jobClient.trim(), rateType: jobRateType, defaultRate: r });
    setJobName('');
    setJobClient('');
    setJobRate('');
  };

  const handleAddJobEntry = (e: FormEvent) => {
    e.preventDefault();
    const targetId = entryJobId || sideJobs[0]?.id;
    const amt = Number(entryAmount);
    if (!targetId || !Number.isFinite(amt)) return;
    onAddSideJobEntry({
      sideJobId: targetId,
      entryDate: new Date().toISOString().slice(0, 10),
      hours: Number(entryHours) || 0,
      amount: amt,
      notes: entryNotes,
    });
    setEntryAmount('');
    setEntryNotes('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">{es.salary.title}</h1>
        <p className="text-sm text-[#94A3B8]">{es.salary.subtitle}</p>
      </div>

      {/* Resumen + Configuración de período */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <label className="block text-xs text-[#94A3B8]">{es.salary.payPeriodLabel}</label>
          <select
            value={payPeriod}
            onChange={(e) => onChangePayPeriod(e.target.value as PayPeriodType)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1.5 text-xs text-white"
          >
            <option value="monthly">{es.salary.periods.monthly}</option>
            <option value="weekly">{es.salary.periods.weekly}</option>
            <option value="biweekly">{es.salary.periods.biweekly}</option>
          </select>
          <label className="mt-2 block text-xs text-[#94A3B8]">{es.salary.hourlyRateLabel}</label>
          <input
            type="number"
            value={hourlyRate}
            onChange={(e) => onChangeHourlyRate(Number(e.target.value) || 0)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1 text-xs text-white"
          />
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.salary.summaryBasePay}</p>
          <p className="mt-1 text-lg font-semibold text-white">{fmt(summary.basePay)}</p>
          <p className="text-xs text-[#64748B]">{totalHours} hs totales</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.salary.summaryItemsTotal}</p>
          <p className="mt-1 text-lg font-semibold text-white">{fmt(summary.itemsTotal)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.salary.summaryToInvoice}</p>
          <p className="mt-1 text-lg font-semibold text-sky-400">{fmt(summary.toInvoice)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#171B24] p-4">
          <p className="text-xs text-[#94A3B8]">{es.salary.summaryGrandTotal}</p>
          <p className="mt-1 text-lg font-semibold text-emerald-400">{fmt(summary.grandTotal)}</p>
          <p className="text-xs text-[#64748B]">
            {es.salary.summarySideJobs}: {fmt(summary.sideJobsTotal)}
          </p>
        </div>
      </div>

      {/* Planilla de horas */}
      <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-4">
        <h2 className="text-base font-medium text-white">{es.salary.hoursSheetTitle}</h2>
        <form onSubmit={handleWorkSubmit} className="grid gap-2 sm:grid-cols-6">
          <input
            type="number"
            min={1}
            max={31}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            placeholder={es.salary.dayLabel}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
          />
          <input
            type="time"
            value={inTime}
            onChange={(e) => setInTime(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
          />
          <input
            type="time"
            value={outTime}
            onChange={(e) => setOutTime(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
          />
          <input
            type="number"
            step="0.5"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder={es.salary.hoursLabel}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={es.salary.notesLabel}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-white"
            style={{ backgroundColor: accent.hex }}
          >
            <Plus className="h-4 w-4" />
            {es.salary.addWorkEntry}
          </button>
        </form>

        <div className="max-h-56 overflow-y-auto divide-y divide-white/5 rounded-lg border border-white/10 bg-[#0F1218]">
          {workEntries.map((w) => (
            <div key={w.id} className="flex items-center justify-between px-4 py-2 text-xs">
              <div className="flex items-center gap-4">
                <span className="font-semibold text-white">Día {w.day}</span>
                <span className="text-[#94A3B8]">
                  {w.inTime} - {w.outTime}
                </span>
                <span className="text-emerald-300">{w.hours} hs</span>
                {w.notes && <span className="rounded bg-white/10 px-2 py-0.5 text-[#CBD5E1]">{w.notes}</span>}
              </div>
              <button
                type="button"
                onClick={() => onDeleteWorkEntry(w.id)}
                className="text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Ítems de cobro + Trabajos aparte */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-medium text-white">{es.salary.incomeItemsTitle}</h2>
            <button
              type="button"
              onClick={handleFetchMono}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5" />
              {es.salary.fetchMonotributo}
            </button>
          </div>
          {monoStatus && <p className="text-xs text-amber-300">{monoStatus}</p>}
          {monoCats.length > 0 && (
            <select
              onChange={(e) => {
                const cat = monoCats.find((c) => c.categoria === e.target.value);
                if (cat) {
                  setItemName(`Monotributo Cat. ${cat.categoria}`);
                  setItemMode('fixed');
                  setItemValue(String(cat.total));
                }
              }}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-xs text-white"
            >
              <option value="">Elegir categoría Monotributo...</option>
              {monoCats.map((c) => (
                <option key={c.categoria} value={c.categoria}>
                  Categoría {c.categoria} — {fmt(c.total)}
                </option>
              ))}
            </select>
          )}

          <form onSubmit={handleItemSubmit} className="grid grid-cols-3 gap-2">
            <input
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={es.salary.incomeItemName}
              className="col-span-3 sm:col-span-1 rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-xs text-white"
            />
            <select
              value={itemMode}
              onChange={(e) => setItemMode(e.target.value as 'fixed' | 'percent')}
              className="rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
            >
              <option value="fixed">{es.salary.incomeItemFixed}</option>
              <option value="percent">{es.salary.incomeItemPercent}</option>
            </select>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.01"
                value={itemValue}
                onChange={(e) => setItemValue(e.target.value)}
                placeholder="Valor"
                className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                +
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {incomeItems.map((ii) => (
              <div
                key={ii.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-xs"
              >
                <span className="text-white">{ii.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-[#CBD5E1]">
                    {ii.mode === 'fixed' ? fmt(ii.value) : `${ii.value}%`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteIncomeItem(ii.id)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-4">
          <h2 className="text-base font-medium text-white">{es.salary.sideJobsTitle}</h2>

          <form onSubmit={handleAddJob} className="grid grid-cols-4 gap-2">
            <input
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder={es.salary.sideJobName}
              className="col-span-2 rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1.5 text-xs text-white"
            />
            <select
              value={jobRateType}
              onChange={(e) => setJobRateType(e.target.value as 'fixed' | 'hourly')}
              className="rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
            >
              <option value="fixed">{es.salary.sideJobTypeFixed}</option>
              <option value="hourly">{es.salary.sideJobTypeHourly}</option>
            </select>
            <button
              type="submit"
              className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white"
            >
              {es.salary.addSideJob}
            </button>
          </form>

          {sideJobs.length > 0 && (
            <form onSubmit={handleAddJobEntry} className="grid grid-cols-4 gap-2">
              <select
                value={entryJobId || sideJobs[0]?.id}
                onChange={(e) => setEntryJobId(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
              >
                {sideJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.5"
                value={entryHours}
                onChange={(e) => setEntryHours(e.target.value)}
                placeholder="Hs"
                className="rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                step="0.01"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="Monto"
                className="rounded-lg border border-white/10 bg-[#0F1218] px-2 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg px-2 py-1.5 text-xs font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                {es.app.add}
              </button>
            </form>
          )}

          <div className="space-y-2">
            {sideJobEntries.map((e) => {
              const job = sideJobs.find((j) => j.id === e.sideJobId);
              return (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-white">{job?.name ?? 'Trabajo'}</span>
                    {e.notes && <span className="ml-2 text-[#94A3B8]">· {e.notes}</span>}
                  </div>
                  <span className="font-semibold text-emerald-400">{fmt(e.amount)}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
