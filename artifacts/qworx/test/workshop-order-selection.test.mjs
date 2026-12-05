import test from "node:test";
import assert from "node:assert/strict";

import {
  hasOrderSpecialty,
  normalizeLegacyOrderChoices,
  resolveSelectedLabels,
  suggestedPieceShape,
  toggleMultiChoice,
} from "../src/lib/workshop-order-selection.ts";

test("shape choices can be combined and individually toggled off", () => {
  const selected = toggleMultiChoice(["L"], "7 مقاعد");
  assert.deepEqual(selected, ["L", "7 مقاعد"]);
  assert.deepEqual(toggleMultiChoice(selected, "L"), ["7 مقاعد"]);
});

test("custom shape joins selected shapes without replacing them", () => {
  assert.deepEqual(
    resolveSelectedLabels(["L", "أخرى"], "أخرى", "موديل زاوية"),
    ["L", "موديل زاوية"],
  );
});

test("piece suggestions depend only on L and U selections", () => {
  assert.equal(suggestedPieceShape(["7 مقاعد", "L"]), "L");
  assert.equal(suggestedPieceShape(["7 مقاعد", "U"]), "U");
  assert.equal(suggestedPieceShape(["7 مقاعد", "مستقيم"]), "normal");
});

test("a single legacy choice still becomes one selected value", () => {
  assert.deepEqual(normalizeLegacyOrderChoices(undefined, "L"), ["L"]);
  assert.deepEqual(normalizeLegacyOrderChoices([], "L"), ["L"]);
  assert.deepEqual(normalizeLegacyOrderChoices(["خياطة"], "تنجيد"), ["خياطة"]);
  assert.equal(hasOrderSpecialty(["تنجيد"]), true);
  assert.equal(hasOrderSpecialty([]), false);
});
