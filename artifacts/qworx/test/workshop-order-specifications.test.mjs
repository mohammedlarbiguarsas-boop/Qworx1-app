import assert from "node:assert/strict";
import test from "node:test";
import { formatWorkshopOrderDimensions } from "../src/lib/workshop-order-specifications.ts";

test("formats production piece lengths in centimeters and skips unfinished rows", () => {
  assert.equal(
    formatWorkshopOrderDimensions([
      { id: "a", name: "3p", length: "150" },
      { id: "b", name: "فرماجة", length: "120" },
      { id: "c", name: "قطعة غير مكتملة", length: "" },
    ]),
    "3p: 150 سم + فرماجة: 120 سم",
  );
});

test("does not store invalid or negative lengths", () => {
  assert.equal(
    formatWorkshopOrderDimensions([
      { id: "a", name: "قطعة", length: "-10" },
      { id: "b", name: " ", length: "100" },
    ]),
    "",
  );
});
