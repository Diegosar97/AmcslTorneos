import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Loader2,
  X,
} from "lucide-react";

export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

const BUTTON_VARIANTS = {
  primary:
    "bg-orange-500 text-white shadow-glow hover:bg-orange-600 active:bg-orange-700",
  dark: "bg-ink-900 text-white hover:bg-ink-800 active:bg-ink-950",
  outline:
    "border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-600",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  subtle:
    "border border-orange-100 bg-orange-50 text-orange-700 hover:bg-orange-100",
  danger: "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
};

const BUTTON_SIZES = {
  sm: "h-9 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-11 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-5 text-base gap-2 rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  className,
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20 disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    >
      {Icon ? <Icon className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40",
        className
      )}
      {...props}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cn("surface", className)} {...props}>
      {children}
    </div>
  );
}

const FieldContext = createContext({ invalid: false, errorId: undefined });

export function Field({ label, hint, error, required, children, className }) {
  const errorId = useId();
  const invalid = Boolean(error);

  return (
    <FieldContext.Provider value={{ invalid, errorId }}>
      <div className={className}>
        {label ? (
          <label className="label-base">
            {label}
            {required ? <span className="ml-0.5 text-orange-500">*</span> : null}
          </label>
        ) : null}
        {children}
        {hint && !error ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
        {error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-rose-600">
            {error}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}

function fieldA11yProps(invalid, errorId, describedBy) {
  return {
    "aria-invalid": invalid || undefined,
    "aria-describedby": invalid ? errorId : describedBy,
  };
}

export function Input({ className, ...props }) {
  const { invalid, errorId } = useContext(FieldContext);
  return (
    <input
      className={cn("input-base", className)}
      {...props}
      {...fieldA11yProps(invalid, errorId, props["aria-describedby"])}
    />
  );
}

export function Select({ className, children, ...props }) {
  const { invalid, errorId } = useContext(FieldContext);
  return (
    <select
      className={cn("input-base cursor-pointer pr-8", className)}
      {...props}
      {...fieldA11yProps(invalid, errorId, props["aria-describedby"])}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }) {
  const { invalid, errorId } = useContext(FieldContext);
  return (
    <textarea
      className={cn("input-base min-h-[96px] resize-y", className)}
      {...props}
      {...fieldA11yProps(invalid, errorId, props["aria-describedby"])}
    />
  );
}

export function FileInput({ className, ...props }) {
  const { invalid, errorId } = useContext(FieldContext);
  return (
    <input
      type="file"
      className={cn(
        "block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-orange-700 hover:file:bg-orange-100",
        invalid && "rounded-xl border border-dashed border-rose-300 bg-rose-50/40 p-2",
        className
      )}
      {...props}
      {...fieldA11yProps(invalid, errorId, props["aria-describedby"])}
    />
  );
}

const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const WEEKDAYS_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function pad2(value) {
  return String(value).padStart(2, "0");
}

function dateToString(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseLocalDate(value) {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isSameDay(a, b) {
  return (
    a &&
    b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDisplayDate(value, mode) {
  const date = parseLocalDate(value);
  if (!date) return "";
  const base = `${date.getDate()} de ${MONTHS_ES[date.getMonth()]} de ${date.getFullYear()}`;
  if (mode === "datetime" && value.length >= 16) {
    return `${base} · ${value.slice(11, 16)}`;
  }
  return base;
}

export function DatePicker({
  value = "",
  onChange,
  mode = "date",
  min,
  max,
  placeholder = "Selecciona una fecha",
  className,
  disabled = false,
}) {
  const { invalid, errorId } = useContext(FieldContext);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState("days");
  const [draft, setDraft] = useState(value || "");
  const [viewDate, setViewDate] = useState(() =>
    startOfMonth(parseLocalDate(value) || new Date())
  );
  const [yearPageStart, setYearPageStart] = useState(() => {
    const year = (parseLocalDate(value) || new Date()).getFullYear();
    return Math.floor(year / 12) * 12;
  });
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 320,
    maxHeight: null,
    centered: false,
  });

  useEffect(() => {
    if (!open) return;
    const date = parseLocalDate(value) || new Date();
    setDraft(value || "");
    setViewDate(startOfMonth(date));
    setPanel("days");
    setYearPageStart(Math.floor(date.getFullYear() / 12) * 12);
  }, [open, value]);

  useEffect(() => {
    if (!open) return undefined;

    function onPointerDown(event) {
      if (triggerRef.current?.contains(event.target)) return;
      if (popoverRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    function onKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function updatePosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const margin = 8;
    const width = Math.min(320, window.innerWidth - 16);
    const popoverHeight =
      popoverRef.current?.scrollHeight || (mode === "datetime" ? 470 : 390);
    const left = Math.min(
      Math.max(rect.left, margin),
      window.innerWidth - width - margin
    );
    const spaceBelow = window.innerHeight - rect.bottom - margin * 2;
    const spaceAbove = rect.top - margin * 2;

    let top;
    let maxHeight = null;
    let centered = false;
    if (popoverHeight <= spaceBelow) {
      top = rect.bottom + margin;
    } else if (popoverHeight <= spaceAbove) {
      top = rect.top - popoverHeight - margin;
    } else {
      centered = true;
      top = Math.max(margin, (window.innerHeight - popoverHeight) / 2);
      maxHeight = window.innerHeight - margin * 2;
    }

    const nextLeft = centered
      ? Math.max(margin, (window.innerWidth - width) / 2)
      : left;

    setPosition((current) => {
      if (
        current.top === top &&
        current.left === nextLeft &&
        current.width === width &&
        current.maxHeight === maxHeight &&
        current.centered === centered
      ) {
        return current;
      }
      return { top, left: nextLeft, width, maxHeight, centered };
    });
  }

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, viewDate, draft, mode, panel]);

  useEffect(() => {
    if (!open) return undefined;
    function onLayoutChange() {
      updatePosition();
    }
    onLayoutChange();
    window.addEventListener("resize", onLayoutChange);
    window.addEventListener("scroll", onLayoutChange, true);
    return () => {
      window.removeEventListener("resize", onLayoutChange);
      window.removeEventListener("scroll", onLayoutChange, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  function toggleOpen() {
    if (disabled) return;
    if (!open) {
      const date = parseLocalDate(value) || new Date();
      setDraft(value || "");
      setViewDate(startOfMonth(date));
      setPanel("days");
      setYearPageStart(Math.floor(date.getFullYear() / 12) * 12);
      updatePosition();
    }
    setOpen((current) => !current);
  }

  const selectedDay = parseLocalDate(draft);
  const todayValue = dateToString(new Date());
  const draftTime =
    mode === "datetime" && draft?.includes("T") ? draft.slice(11, 16) : "12:00";
  const minValue = min ? String(min).slice(0, 10) : null;
  const maxValue = max ? String(max).slice(0, 10) : null;
  const minYear = minValue ? Number(minValue.slice(0, 4)) : 1900;
  const maxYear = maxValue ? Number(maxValue.slice(0, 4)) : new Date().getFullYear() + 10;
  const years = Array.from({ length: 12 }, (_, index) => yearPageStart + index);

  function isMonthDisabled(year, monthIndex) {
    if (year < minYear || year > maxYear) return true;
    const minMonth = minValue ? Number(minValue.slice(5, 7)) - 1 : 0;
    const maxMonth = maxValue ? Number(maxValue.slice(5, 7)) - 1 : 11;
    if (year === minYear && minValue && monthIndex < minMonth) return true;
    if (year === maxYear && maxValue && monthIndex > maxMonth) return true;
    return false;
  }

  const hours = useMemo(
    () => Array.from({ length: 24 }, (_, index) => pad2(index)),
    []
  );
  const minutes = useMemo(() => {
    const base = Array.from({ length: 12 }, (_, index) => pad2(index * 5));
    const currentMinute = draftTime.slice(3, 5);
    return base.includes(currentMinute)
      ? base
      : [...base, currentMinute].sort();
  }, [draftTime]);

  const days = useMemo(() => {
    const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, index) => {
      return new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    });
  }, [viewDate]);

  function shiftMonth(delta) {
    setViewDate(
      (current) => new Date(current.getFullYear(), current.getMonth() + delta, 1)
    );
  }

  function shiftYear(delta) {
    setViewDate(
      (current) => new Date(current.getFullYear() + delta, current.getMonth(), 1)
    );
  }

  function chooseMonth(monthIndex) {
    setViewDate(new Date(viewDate.getFullYear(), monthIndex, 1));
    setPanel("days");
  }

  function chooseYear(year) {
    setViewDate(new Date(year, viewDate.getMonth(), 1));
    setPanel("months");
  }

  function chooseDay(day) {
    const dayValue = dateToString(day);
    if (mode === "date") {
      setDraft(dayValue);
      onChange?.(dayValue);
      setOpen(false);
      return;
    }
    const time = draft?.includes("T") ? draft.slice(11, 16) : "12:00";
    setDraft(`${dayValue}T${time}`);
    setViewDate(startOfMonth(day));
  }

  function selectToday() {
    const today = new Date();
    setPanel("days");
    setViewDate(startOfMonth(today));
    if (mode === "date") {
      chooseDay(today);
      return;
    }
    const time = draft?.includes("T")
      ? draft.slice(11, 16)
      : `${pad2(today.getHours())}:${pad2(today.getMinutes())}`;
    setDraft(`${dateToString(today)}T${time}`);
  }

  function changeTime(part, nextValue) {
    const datePart = draft ? draft.slice(0, 10) : dateToString(new Date());
    const [currentHour, currentMinute] = draftTime.split(":");
    const nextTime =
      part === "hour"
        ? `${nextValue}:${currentMinute}`
        : `${currentHour}:${nextValue}`;
    setDraft(`${datePart}T${nextTime}`);
  }

  function clearValue() {
    setDraft("");
    onChange?.("");
    setOpen(false);
  }

  function applyValue() {
    onChange?.(draft);
    setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        onClick={toggleOpen}
        className={cn(
          "input-base flex cursor-pointer items-center justify-between gap-2 text-left",
          !value && "text-slate-400",
          className
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate">
            {value ? formatDisplayDate(value, mode) : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open
        ? createPortal(
            <>
              {position.centered ? (
                <div
                  className="fixed inset-0 z-[59] bg-ink-950/35 backdrop-blur-[2px]"
                  onClick={() => setOpen(false)}
                  aria-hidden="true"
                />
              ) : null}
              <div
                ref={popoverRef}
                role="dialog"
                aria-label="Seleccionar fecha"
                className="fixed z-[60] max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
                style={{
                  top: position.top,
                  left: position.left,
                  width: position.width,
                  maxHeight: position.maxHeight || undefined,
                }}
              >
              {panel === "days" ? (
                <div className="mb-2 flex items-center justify-between gap-1">
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => shiftYear(-1)}
                      aria-label="Año anterior"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="Mes anterior"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanel("months")}
                    title="Elegir mes y año"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-black text-slate-800 transition hover:bg-slate-100"
                  >
                    {MONTHS_ES[viewDate.getMonth()]} {viewDate.getFullYear()}
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="Mes siguiente"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftYear(1)}
                      aria-label="Año siguiente"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : panel === "months" ? (
                <div className="mb-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => shiftYear(-1)}
                    aria-label="Año anterior"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYearPageStart(Math.floor(viewDate.getFullYear() / 12) * 12);
                      setPanel("years");
                    }}
                    title="Elegir año"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-black text-slate-800 transition hover:bg-slate-100"
                  >
                    {viewDate.getFullYear()}
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftYear(1)}
                    aria-label="Año siguiente"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="mb-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setYearPageStart((current) => current - 12)}
                    aria-label="Años anteriores"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-black text-slate-800">
                    {yearPageStart} – {yearPageStart + 11}
                  </span>
                  <button
                    type="button"
                    onClick={() => setYearPageStart((current) => current + 12)}
                    aria-label="Años siguientes"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {panel === "days" ? (
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS_ES.map((weekday) => (
                    <div
                      key={weekday}
                      className="py-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400"
                    >
                      {weekday}
                    </div>
                  ))}
                  {days.map((day) => {
                    const dayValue = dateToString(day);
                    const inCurrentMonth = day.getMonth() === viewDate.getMonth();
                    const selected = isSameDay(day, selectedDay);
                    const isToday = dayValue === todayValue;
                    const isDisabled =
                      (minValue && dayValue < minValue) ||
                      (maxValue && dayValue > maxValue);

                    return (
                      <button
                        key={dayValue}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => chooseDay(day)}
                        className={cn(
                          "flex h-9 w-full items-center justify-center rounded-xl text-sm font-semibold transition",
                          inCurrentMonth ? "text-slate-700" : "text-slate-300",
                          !isDisabled &&
                            "hover:bg-orange-50 hover:text-orange-600",
                          selected &&
                            "bg-orange-500 text-white shadow-glow hover:bg-orange-500 hover:text-white",
                          !selected &&
                            isToday &&
                            "ring-1 ring-inset ring-orange-300 text-orange-600",
                          isDisabled && "cursor-not-allowed opacity-30"
                        )}
                      >
                        {day.getDate()}
                      </button>
                    );
                  })}
                </div>
              ) : panel === "months" ? (
                <div className="grid grid-cols-3 gap-1 py-1">
                  {MONTHS_ES.map((month, index) => {
                    const disabled = isMonthDisabled(viewDate.getFullYear(), index);
                    const selected = viewDate.getMonth() === index;
                    return (
                      <button
                        key={month}
                        type="button"
                        disabled={disabled}
                        onClick={() => chooseMonth(index)}
                        className={cn(
                          "flex h-14 items-center justify-center rounded-xl text-xs font-semibold transition",
                          selected
                            ? "bg-orange-500 text-white shadow-glow hover:bg-orange-500 hover:text-white"
                            : "text-slate-700",
                          !selected &&
                            !disabled &&
                            "hover:bg-orange-50 hover:text-orange-600",
                          disabled && "cursor-not-allowed opacity-30"
                        )}
                      >
                        {month}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1 py-1">
                  {years.map((year) => {
                    const disabled = year < minYear || year > maxYear;
                    const selected = viewDate.getFullYear() === year;
                    return (
                      <button
                        key={year}
                        type="button"
                        disabled={disabled}
                        onClick={() => chooseYear(year)}
                        className={cn(
                          "flex h-10 items-center justify-center rounded-xl text-sm font-semibold transition",
                          selected
                            ? "bg-orange-500 text-white shadow-glow hover:bg-orange-500 hover:text-white"
                            : "text-slate-700",
                          !selected &&
                            !disabled &&
                            "hover:bg-orange-50 hover:text-orange-600",
                          disabled && "cursor-not-allowed opacity-30"
                        )}
                      >
                        {year}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "datetime" && panel === "days" ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Hora
                  </span>
                  <select
                    value={draftTime.slice(0, 2)}
                    onChange={(event) => changeTime("hour", event.target.value)}
                    className="input-base h-9 w-[4.75rem] py-0 text-center text-sm"
                    aria-label="Hora"
                  >
                    {hours.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                  <span className="text-sm font-bold text-slate-400">:</span>
                  <select
                    value={draftTime.slice(3, 5)}
                    onChange={(event) => changeTime("minute", event.target.value)}
                    className="input-base h-9 w-[4.75rem] py-0 text-center text-sm"
                    aria-label="Minutos"
                  >
                    {minutes.map((minute) => (
                      <option key={minute} value={minute}>
                        {minute}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={clearValue}>
                    Limpiar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={selectToday}>
                    Hoy
                  </Button>
                </div>
                {mode === "datetime" ? (
                  <Button size="sm" onClick={applyValue} disabled={!draft}>
                    Aplicar
                  </Button>
                ) : null}
              </div>
            </div>
            </>,
            document.body
          )
        : null}
    </>
  );
}

const BADGE_TONES = {
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  dark: "bg-ink-900 text-white ring-ink-800",
};

export function Badge({ tone = "neutral", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset",
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, icon: Icon, actions, className }) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="flex items-center gap-3">
        {Icon ? (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink-900 text-orange-400 shadow-glow">
            <Icon className="h-5 w-5" />
          </span>
        ) : null}
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      {Icon ? (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon className="h-7 w-7" />
        </span>
      ) : null}
      <h3 className="text-base font-bold text-slate-800">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Loading({ label = "Cargando…" }) {
  return (
    <div className="flex items-center justify-center gap-3 py-20 text-sm font-medium text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
      {label}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "orange" }) {
  const tones = {
    orange: "bg-orange-50 text-orange-600",
    blue: "bg-sky-50 text-sky-600",
    green: "bg-emerald-50 text-emerald-600",
    violet: "bg-violet-50 text-violet-600",
  };
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", tones[tone])}>
        {Icon ? <Icon className="h-6 w-6" /> : null}
      </span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="text-2xl font-black text-slate-900">{value}</p>
      </div>
    </Card>
  );
}

const ALERT_TONES = {
  info: "border-sky-200 bg-sky-50 text-sky-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-800",
};

export function Alert({ tone = "info", children }) {
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm font-medium", ALERT_TONES[tone])}>
      {children}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative z-10 flex max-h-[calc(100dvh-1rem)] w-full animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl",
          sizes[size]
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-black tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
          </div>
          <IconButton icon={X} label="Cerrar" onClick={onClose} />
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}

export function SectionCard({ title, subtitle, icon: Icon, actions, children, className }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          {Icon ? <Icon className="h-5 w-5 text-orange-500" /> : null}
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">{title}</h2>
            {subtitle ? <p className="text-xs text-slate-400">{subtitle}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </Card>
  );
}
