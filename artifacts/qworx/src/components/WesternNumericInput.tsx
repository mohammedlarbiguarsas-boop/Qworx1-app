import * as React from "react";

import { cn } from "@/lib/utils";
import { normalizeNumericInput, normalizeWesternDigits } from "@/lib/number-format";

type WesternNumericInputProps = React.ComponentProps<"input">;

export const WesternNumericInput = React.forwardRef<HTMLInputElement, WesternNumericInputProps>(
  ({ className, type: _type, inputMode, min, max, step, onChange, onBlur, ...props }, ref) => {
    const setConstraints = (input: HTMLInputElement, value: string) => {
      if (!value) {
        input.setCustomValidity("");
        return;
      }

      const numeric = Number(value);
      if (min !== undefined && numeric < Number(min)) {
        input.setCustomValidity(`أدخل قيمة لا تقل عن ${min}`);
        return;
      }
      if (max !== undefined && numeric > Number(max)) {
        input.setCustomValidity(`أدخل قيمة لا تزيد عن ${max}`);
        return;
      }
      const stepValue = step === undefined ? 1 : step === "any" ? null : Number(step);
      const stepBase = min === undefined ? 0 : Number(min);
      if (stepValue && Number.isFinite(stepValue)) {
        const steps = (numeric - stepBase) / stepValue;
        if (Math.abs(steps - Math.round(steps)) > 1e-8) {
          input.setCustomValidity(`أدخل قيمة بفاصل ${step}`);
          return;
        }
      }
      input.setCustomValidity("");
    };

    return (
      <input
        {...props}
        ref={ref}
        type="text"
        inputMode={inputMode ?? "decimal"}
        min={min}
        max={max}
        step={step}
        className={cn(className)}
        onChange={(event) => {
          const input = event.currentTarget;
          const before = input.value;
          const selectionStart = input.selectionStart ?? before.length;
          const normalized = normalizeNumericInput(before);
          if (normalized !== before) {
            const cursor = normalizeNumericInput(before.slice(0, selectionStart)).length;
            input.value = normalized;
            input.setSelectionRange(cursor, cursor);
          }
          setConstraints(input, normalized);
          onChange?.(event);
        }}
        onBlur={(event) => {
          const input = event.currentTarget;
          const normalized = normalizeNumericInput(input.value);
          if (normalized !== input.value) input.value = normalized;
          if (normalized === "" || normalized === ".") {
            input.value = "0";
            setConstraints(input, "0");
            onChange?.(event);
          } else {
            setConstraints(input, normalized);
          }
          onBlur?.(event);
        }}
      />
    );
  },
);

WesternNumericInput.displayName = "WesternNumericInput";

export const WesternDigitsInput = React.forwardRef<HTMLInputElement, WesternNumericInputProps>(
  ({ className, type: _type, inputMode, onChange, ...props }, ref) => (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode={inputMode ?? "numeric"}
      className={cn(className)}
      onChange={(event) => {
        const input = event.currentTarget;
        const before = input.value;
        const cursor = input.selectionStart ?? before.length;
        const normalized = normalizeWesternDigits(before);
        if (normalized !== before) {
          const nextCursor = normalizeWesternDigits(before.slice(0, cursor)).length;
          input.value = normalized;
          input.setSelectionRange(nextCursor, nextCursor);
        }
        onChange?.(event);
      }}
    />
  ),
);

WesternDigitsInput.displayName = "WesternDigitsInput";
