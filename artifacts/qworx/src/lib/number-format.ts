export const WESTERN_DIGIT_LOCALE = "ar-DZ-u-nu-latn";

const arabicIndicDigits = "٠١٢٣٤٥٦٧٨٩";
const easternArabicDigits = "۰۱۲۳۴۵۶۷۸۹";

export function latinDigitLocale(locale?: string) {
  const base = locale && locale !== "default" ? locale.split("-u-")[0] : "en-US";
  return `${base}-u-nu-latn`;
}

export function toWesternDigits(value: string | number) {
  return String(value)
    .replace(/[٠-٩]/g, (digit) => String(arabicIndicDigits.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(easternArabicDigits.indexOf(digit)));
}

export function normalizeNumericInput(value: string) {
  const allowed = value.replace(/[^0-9.,]/g, "").replace(/,/g, ".");
  const separatorIndex = allowed.indexOf(".");
  if (separatorIndex < 0) return allowed;
  return `${allowed.slice(0, separatorIndex + 1)}${allowed.slice(separatorIndex + 1).replace(/\./g, "")}`;
}

export function normalizeWesternDigits(value: string) {
  return value.replace(/[^0-9]/g, "");
}

export function parseNumericInput(value: string) {
  const normalized = normalizeNumericInput(value);
  if (!normalized || normalized === ".") return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function formatNumber(
  value: string | number | null | undefined,
  options: Intl.NumberFormatOptions = {},
  locale = WESTERN_DIGIT_LOCALE,
) {
  const raw = value == null || value === "" ? 0 : Number(toWesternDigits(value));
  const numeric = Number.isFinite(raw) ? raw : 0;
  return new Intl.NumberFormat(latinDigitLocale(locale), options).format(numeric);
}
