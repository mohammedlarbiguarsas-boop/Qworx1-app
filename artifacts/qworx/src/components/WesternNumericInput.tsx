import * as React from "react";

import { cn } from "@/lib/utils";
import { normalizeNumericInput, toWesternDigits } from "@/lib/number-format";

type WesternNumericInputProps = React.ComponentProps<"input">;
type OptionalNumericInputProps = WesternNumericInputProps & { emptyOnBlur?: boolean };
const normalizeNumber = (value: string) => normalizeNumericInput(toWesternDigits(value));

export function normalizeNumericBlurValue(value: string, emptyOnBlur = false) {
  const normalized = normalizeNumber(value);
  if (normalized === "" || normalized === ".") return emptyOnBlur ? "" : "0";
  return normalized;
}

export const WesternNumericInput = React.forwardRef<HTMLInputElement, OptionalNumericInputProps>(
  ({ className, type: _type, inputMode, min, max, step, onChange, onBlur, emptyOnBlur, ...props }, ref) => {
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
          const normalized = normalizeNumber(before);
          if (normalized !== before) {
            const cursor = normalizeNumber(before.slice(0, selectionStart)).length;
            input.value = normalized;
            input.setSelectionRange(cursor, cursor);
          }
          setConstraints(input, normalized);
          onChange?.(event);
        }}
        onBlur={(event) => {
          const input = event.currentTarget;
          const raw = input.value;
          const normalized = normalizeNumericBlurValue(raw, emptyOnBlur);
          if (normalized !== input.value) input.value = normalized;
          setConstraints(input, normalized);
          if (raw === "" || raw === "." || (emptyOnBlur && raw !== normalized)) onChange?.(event);
          onBlur?.(event);
        }}
      />
    );
  },
);

WesternNumericInput.displayName = "WesternNumericInput";

const normalizePhoneInput = (value: string) =>
  toWesternDigits(value).replace(/[^0-9+\s-]/g, "");

export const PhoneInput = React.forwardRef<HTMLInputElement, WesternNumericInputProps>(
  ({ className, type: _type, inputMode, onChange, ...props }, ref) => (
    <input
      {...props}
      ref={ref}
      type="tel"
      inputMode={inputMode ?? "tel"}
      className={cn(className)}
      onChange={(event) => {
        const input = event.currentTarget;
        const before = input.value;
        const cursor = input.selectionStart ?? before.length;
        const normalized = normalizePhoneInput(before);
        if (normalized !== before) {
          input.value = normalized;
          const nextCursor = normalizePhoneInput(before.slice(0, cursor)).length;
          input.setSelectionRange(nextCursor, nextCursor);
        }
        onChange?.(event);
      }}
    />
  ),
);

PhoneInput.displayName = "PhoneInput";
