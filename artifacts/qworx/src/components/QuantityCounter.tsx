import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type QuantityCounterProps = {
  value: number | string;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  ariaLabel?: string;
  testId?: string;
  incrementTestId?: string;
  decrementTestId?: string;
  inputTestId?: string;
  decrementFirst?: boolean;
  className?: string;
  inputClassName?: string;
  incrementButtonClassName?: string;
  decrementButtonClassName?: string;
  incrementIcon?: ReactNode;
  decrementIcon?: ReactNode;
};

const westernizeDigits = (value: string) =>
  value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));

const normalizeDraft = (value: string) => {
  const western = westernizeDigits(value).replace(/,/g, ".");
  const filtered = western.replace(/[^0-9.]/g, "");
  const separatorIndex = filtered.indexOf(".");
  return separatorIndex < 0
    ? filtered
    : `${filtered.slice(0, separatorIndex + 1)}${filtered.slice(separatorIndex + 1).replace(/\./g, "")}`;
};

const toNumber = (value: string | number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const formatValue = (value: number) => {
  if (!Number.isFinite(value)) return "0";
  return String(Number(value.toFixed(4)));
};

export function QuantityCounter({
  value,
  onChange,
  step = 1,
  min = 0,
  max,
  unit,
  ariaLabel = "الكمية",
  testId,
  incrementTestId,
  decrementTestId,
  inputTestId,
  decrementFirst = false,
  className = "",
  inputClassName = "",
  incrementButtonClassName = "flex size-12 items-center justify-center rounded-xl bg-[#e8f0e8] text-[#315d40]",
  decrementButtonClassName = "flex size-12 items-center justify-center rounded-xl bg-[#f1f1eb] text-[#58655d]",
  incrementIcon = <Plus className="size-6" />,
  decrementIcon = <Minus className="size-6" />,
}: QuantityCounterProps) {
  const [draft, setDraft] = useState(() => formatValue(toNumber(value)));
  const draftRef = useRef(draft);
  const onChangeRef = useRef(onChange);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusedRef = useRef(false);
  const repeatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatStartedAtRef = useRef(0);
  const repeatCountRef = useRef(0);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!focusedRef.current) {
      const next = formatValue(toNumber(value));
      draftRef.current = next;
      setDraft(next);
    }
  }, [value]);

  useEffect(
    () => () => {
      if (repeatTimerRef.current) clearTimeout(repeatTimerRef.current);
    },
    [],
  );

  const setCurrentDraft = (next: string) => {
    draftRef.current = next;
    setDraft(next);
  };

  const emit = (next: number) => {
    const bounded = Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, next));
    const rounded = Number(bounded.toFixed(4));
    setCurrentDraft(formatValue(rounded));
    onChangeRef.current(rounded);
  };

  const adjust = (direction: -1 | 1, multiplier = 1) => {
    const currentDraft = normalizeDraft(draftRef.current);
    const current = currentDraft === "" || currentDraft === "." ? 0 : Number(currentDraft);
    const next = Math.max(min, current + direction * step * multiplier);
    emit(next);
  };

  const clearRepeat = () => {
    if (repeatTimerRef.current) clearTimeout(repeatTimerRef.current);
    repeatTimerRef.current = null;
  };

  const scheduleRepeat = (direction: -1 | 1) => {
    const tick = () => {
      const elapsed = Date.now() - repeatStartedAtRef.current;
      const multiplier = elapsed >= 3500 ? 5 : elapsed >= 1700 ? 2 : 1;
      adjust(direction, multiplier);
      repeatCountRef.current += 1;
      repeatTimerRef.current = setTimeout(tick, 145);
    };
    repeatTimerRef.current = setTimeout(tick, 360);
  };

  const startRepeat = (direction: -1 | 1) => {
    clearRepeat();
    suppressClickRef.current = true;
    repeatCountRef.current = 0;
    repeatStartedAtRef.current = Date.now();
    scheduleRepeat(direction);
  };

  const endRepeat = (direction: -1 | 1) => {
    clearRepeat();
    if (repeatCountRef.current === 0) adjust(direction);
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
  };

  const renderButton = (
    direction: -1 | 1,
    icon: ReactNode,
    buttonClassName: string,
    label: string,
  ) => (
    <button
      type="button"
      aria-label={`${direction > 0 ? "زيادة" : "إنقاص"} ${ariaLabel}`}
      data-testid={
        direction > 0
          ? incrementTestId ?? (testId ? `${testId}-increase` : undefined)
          : decrementTestId ?? (testId ? `${testId}-decrease` : undefined)
      }
      className={`${buttonClassName} touch-none select-none`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        startRepeat(direction);
      }}
      onPointerUp={() => endRepeat(direction)}
      onPointerCancel={clearRepeat}
      onClick={(event) => {
        if (event.detail === 0 && !suppressClickRef.current) adjust(direction);
      }}
      title={label}
    >
      {icon}
    </button>
  );

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {decrementFirst
        ? renderButton(-1, decrementIcon, decrementButtonClassName, `إنقاص ${ariaLabel}`)
        : renderButton(1, incrementIcon, incrementButtonClassName, `زيادة ${ariaLabel}`)}
      <div className="flex min-w-0 items-center gap-1">
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          dir="ltr"
          value={draft}
          aria-label={ariaLabel}
          data-testid={inputTestId ?? (testId ? `${testId}-input` : undefined)}
          className={`h-12 min-w-[7.5ch] w-[7.5ch] rounded-lg border border-[#dce0d8] bg-white px-1 text-center text-lg font-extrabold tabular-nums outline-none focus:border-[#5d906f] ${inputClassName}`}
          onFocus={() => {
            focusedRef.current = true;
            requestAnimationFrame(() => inputRef.current?.select());
          }}
          onClick={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const normalized = normalizeDraft(event.currentTarget.value);
            setCurrentDraft(normalized);
            const parsed = normalized === "" || normalized === "." ? 0 : Number(normalized);
            if (Number.isFinite(parsed)) {
              onChangeRef.current(Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, parsed)));
            }
          }}
          onBlur={() => {
            focusedRef.current = false;
            const normalized = normalizeDraft(draftRef.current);
            const parsed = normalized === "" || normalized === "." ? 0 : Number(normalized);
            if (normalized === "" || normalized === ".") {
              setCurrentDraft("0");
              onChangeRef.current(0);
            } else {
              emit(Number.isFinite(parsed) ? parsed : 0);
            }
          }}
        />
        {unit ? <span className="shrink-0 text-sm font-semibold">{unit}</span> : null}
      </div>
      {decrementFirst
        ? renderButton(1, incrementIcon, incrementButtonClassName, `زيادة ${ariaLabel}`)
        : renderButton(-1, decrementIcon, decrementButtonClassName, `إنقاص ${ariaLabel}`)}
    </div>
  );
}

