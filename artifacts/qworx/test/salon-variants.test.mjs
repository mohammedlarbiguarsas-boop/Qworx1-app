import assert from "node:assert/strict";
import test from "node:test";

import {
  cloneSalonVariant,
  groupSalonVariants,
  removeSalonVariant,
  salonVariantLabel,
  selectSalonVariant,
} from "../src/lib/salon-variants.ts";
import { calculateSalonScale } from "../src/lib/simple-salon.ts";

const legacyModel = {
  id: "old-model",
  workshopId: "workshop",
  name: "أرينا",
  type: "corner_l",
  typeLabel: "L",
  sofaType: "L",
  seatCount: 7,
  salePrice: null,
  components: [{ id: "piece", name: "3p", length: 150, materialUse: [] }],
  materialItems: [{ id: "item", materialId: "wood", quantity: "2" }],
};

test("an old saved model appears as a one-type salon without losing its fields", () => {
  const [salon] = groupSalonVariants([legacyModel]);
  assert.equal(salon.id, "old-model");
  assert.equal(salon.name, "أرينا");
  assert.equal(salon.variants.length, 1);
  assert.equal(salonVariantLabel(salon.variants[0]), "L · 7 مقاعد");
  assert.equal(salon.variants[0].components[0].length, 150);
  assert.equal(salon.variants[0].materialItems[0].quantity, "2");
});

test("legacy seat-only types do not repeat the seat count in their label", () => {
  assert.equal(
    salonVariantLabel({ ...legacyModel, type: "seven_seats", sofaType: "7-seat", seatCount: 7 }),
    "7 مقاعد",
  );
});

test("two saved variants appear under the same salon", () => {
  const models = [
    { ...legacyModel, id: "type-l", salonId: "salon-1", salonName: "أرينا" },
    {
      ...legacyModel,
      id: "type-u",
      salonId: "salon-1",
      salonName: "أرينا",
      sofaType: "U",
      seatCount: 6,
    },
  ];
  const [salon] = groupSalonVariants(models, [{ id: "salon-1", name: "أرينا" }]);
  assert.equal(salon.variants.length, 2);
  assert.deepEqual(salon.variants.map(salonVariantLabel), ["L · 7 مقاعد", "U · 6 مقاعد"]);
});

test("copying a type keeps its details in separate editable data", () => {
  const original = {
    ...legacyModel,
    salePrice: "27500.00",
    components: [{ ...legacyModel.components[0] }],
  };
  const copy = cloneSalonVariant(original);
  copy.components[0].length = 175;
  assert.equal(original.components[0].length, 150);
  assert.equal(copy.components[0].length, 175);
  assert.equal(copy.id, original.id);
  assert.equal(copy.salePrice, "27500.00");
});

test("deleting one type leaves its salon and remaining types intact", () => {
  const [salon] = groupSalonVariants(
    [
      { ...legacyModel, id: "type-l", salonId: "salon-1", salonName: "أرينا" },
      { ...legacyModel, id: "type-u", salonId: "salon-1", salonName: "أرينا", sofaType: "U" },
    ],
    [{ id: "salon-1", name: "أرينا" }],
  );
  const remaining = removeSalonVariant(salon, "type-l");
  assert.equal(remaining.id, "salon-1");
  assert.equal(remaining.name, "أرينا");
  assert.deepEqual(
    remaining.variants.map((variant) => variant.id),
    ["type-u"],
  );
});

test("the calculator uses the explicitly selected salon type", () => {
  const [salon] = groupSalonVariants([
    {
      ...legacyModel,
      id: "short",
      salonId: "salon-1",
      salonName: "أرينا",
      components: [
        {
          id: "p1",
          name: "3p",
          length: 150,
          lengthUnit: "cm",
          defaultQuantity: 1,
          laborCost: 0,
          materialUse: [],
        },
      ],
    },
    {
      ...legacyModel,
      id: "long",
      salonId: "salon-1",
      salonName: "أرينا",
      components: [
        {
          id: "p1",
          name: "3p",
          length: 200,
          lengthUnit: "cm",
          defaultQuantity: 1,
          laborCost: 0,
          materialUse: [],
        },
      ],
    },
  ]);
  const selected = selectSalonVariant(salon, "long");
  assert.equal(selected.id, "long");
  const ratio = calculateSalonScale(
    [{ id: "p1", name: "3p", lengthCm: selected.components[0].length }],
    { p1: "220" },
  );
  assert.equal(ratio.ratio, 1.1);
});
