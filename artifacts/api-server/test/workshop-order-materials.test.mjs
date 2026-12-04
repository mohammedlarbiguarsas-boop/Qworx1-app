import assert from "node:assert/strict";
import test from "node:test";
import { normalizeWorkshopOrderMaterials } from "../src/lib/workshop-order-materials.ts";

test("accepts free materials and ignores fully blank rows", () => {
  const result = normalizeWorkshopOrderMaterials([
    { itemName: "قماش", category: "مواد أخرى", unit: "meter", quantity: "2.5" },
    { itemName: "", inventoryItemId: "", quantity: "" },
  ]);
  assert.equal(result.invalid, false);
  assert.deepEqual(result.materials, [
    {
      inventoryItemId: "",
      itemName: "قماش",
      category: "مواد أخرى",
      unit: "meter",
      quantity: 2.5,
    },
  ]);
});

test("allows an empty materials list", () => {
  assert.deepEqual(normalizeWorkshopOrderMaterials([]), { invalid: false, materials: [] });
  assert.deepEqual(normalizeWorkshopOrderMaterials(undefined), { invalid: false, materials: [] });
});

test("rejects invalid quantities and duplicate inventory links", () => {
  assert.equal(normalizeWorkshopOrderMaterials([
    { itemName: "قماش", quantity: 0 },
  ]).invalid, true);
  assert.equal(normalizeWorkshopOrderMaterials([
    { inventoryItemId: "item-1", itemName: "قماش", quantity: 1 },
    { inventoryItemId: "item-1", itemName: "قماش", quantity: 2 },
  ]).invalid, true);
});
