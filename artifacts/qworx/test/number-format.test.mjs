import assert from "node:assert/strict";
import test from "node:test";

import {
  formatNumber,
  normalizeNumericInput,
  normalizeWesternDigits,
  parseNumericInput,
} from "../src/lib/number-format.ts";

test("numeric input keeps Western digits and normalizes decimal commas", () => {
  assert.equal(normalizeNumericInput("12,75"), "12.75");
  assert.equal(normalizeNumericInput(" ١-2,5x"), "2.5");
  assert.equal(normalizeNumericInput("1,2.3"), "1.23");
  assert.equal(normalizeWesternDigits("٠١2٣ 4"), "24");
});

test("negative signs and empty fields cannot create negative values", () => {
  assert.equal(parseNumericInput("-12.5"), 12.5);
  assert.equal(parseNumericInput(""), 0);
  assert.equal(parseNumericInput("."), 0);
});

test("formatted numbers use Western digits and keep grouping separators", () => {
  const formatted = formatNumber(1_234_567.89, { maximumFractionDigits: 2 });
  assert.match(formatted, /1/);
  assert.match(formatted, /234/);
  assert.match(formatted, /[,\u00a0\u202f ]/);
  assert.doesNotMatch(formatted, /[٠-٩۰-۹]/);
});
