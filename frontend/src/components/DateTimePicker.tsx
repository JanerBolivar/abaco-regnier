import { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

interface DateTimePickerProps {
  value: string; // YYYY-MM-DDTHH:mm
  onChange: (value: string) => void;
  placeholder?: string;
  rangeStart?: string;
  rangeEnd?: string;
  minDate?: string;
  required?: boolean;
  disabled?: boolean;
}

const WEEKDAYS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa'];
const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function parseLocal(val?: string): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDateOnly(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatOutput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Seleccionar fecha y hora',
  rangeStart,
  rangeEnd,
  minDate,
  required,
  disabled,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseLocal(value);
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate ?? new Date());

  useEffect(() => {
    if (selectedDate) {
      setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const startOnly = parseLocal(rangeStart) ? toDateOnly(parseLocal(rangeStart)!) : null;
  const endOnly = parseLocal(rangeEnd) ? toDateOnly(parseLocal(rangeEnd)!) : null;
  const minOnly = parseLocal(minDate) ? toDateOnly(parseLocal(minDate)!) : null;
  const selectedOnly = selectedDate ? toDateOnly(selectedDate) : null;
  const todayOnly = toDateOnly(new Date());

  const handleSelectDay = (day: number) => {
    const base = selectedDate ?? new Date();
    const next = new Date(year, month, day, base.getHours(), base.getMinutes());
    onChange(formatOutput(next));
  };

  const handleTimeChange = (hours: number, minutes: number) => {
    const base = selectedDate ?? new Date(year, month, new Date().getDate(), 8, 0);
    const next = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      hours,
      minutes,
    );
    onChange(formatOutput(next));
  };

  const displayLabel = selectedDate
    ? `${selectedDate.toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })} · ${pad(selectedDate.getHours())}:${pad(selectedDate.getMinutes())}`
    : placeholder;

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        required={required}
        value={value}
        onChange={() => undefined}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
          disabled
            ? 'cursor-not-allowed bg-slate-100 border-slate-200 text-slate-500'
            : open
              ? 'cursor-pointer border-emerald-500 ring-2 ring-emerald-500/20 bg-white'
              : 'cursor-pointer border-slate-300 hover:border-slate-400 bg-white'
        }`}
      >
        <span className={selectedDate ? 'text-slate-900' : 'text-slate-400'}>
          {displayLabel}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          {/* Header */}
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-slate-900">
              {MONTHS[month]} {year}
            </span>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekdays */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }

              const cellDate = new Date(year, month, day);
              const isDisabled = minOnly !== null && cellDate < minOnly;
              const isSelected =
                selectedOnly !== null && cellDate.getTime() === selectedOnly.getTime();
              const isToday = cellDate.getTime() === todayOnly.getTime();
              const isInRange =
                startOnly !== null &&
                endOnly !== null &&
                startOnly <= endOnly &&
                cellDate >= startOnly &&
                cellDate <= endOnly;
              const isEndpoint =
                (startOnly !== null && cellDate.getTime() === startOnly.getTime()) ||
                (endOnly !== null && cellDate.getTime() === endOnly.getTime());

              let dayClasses =
                'text-slate-700 hover:bg-slate-100 cursor-pointer';
              if (isDisabled) {
                dayClasses = 'text-slate-300 cursor-not-allowed';
              } else if (isSelected || isEndpoint) {
                dayClasses = 'bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer';
              } else if (isInRange) {
                dayClasses = 'bg-emerald-50 text-emerald-800 font-medium hover:bg-emerald-100 cursor-pointer';
              } else if (isToday) {
                dayClasses = 'border border-emerald-500 text-emerald-700 font-semibold hover:bg-emerald-50 cursor-pointer';
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectDay(day)}
                  className={`flex h-8 w-full items-center justify-center rounded-md transition-colors ${dayClasses}`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Time selector */}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Hora
            </div>
            <div className="flex items-center gap-1">
              <select
                value={selectedDate ? selectedDate.getHours() : 8}
                onChange={(e) =>
                  handleTimeChange(
                    Number(e.target.value),
                    selectedDate ? selectedDate.getMinutes() : 0,
                  )
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {pad(h)}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400">:</span>
              <select
                value={selectedDate ? selectedDate.getMinutes() : 0}
                onChange={(e) =>
                  handleTimeChange(
                    selectedDate ? selectedDate.getHours() : 8,
                    Number(e.target.value),
                  )
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={m}>
                    {pad(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => onChange(formatOutput(new Date()))}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
