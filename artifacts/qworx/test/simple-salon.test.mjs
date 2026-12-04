import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateSalonCost,
  calculateSalonScale,
  normalizeSalonModel,
  suggestedPieces,
} from "../src/lib/simple-salon.ts";

test("suggested pieces cover common shapes and freely chosen seat counts", () => {
  assert.deepEqual(suggestedPieces("normal", 7), ["1p", "1p", "2p", "3p"]);
  assert.deepEqual(suggestedPieces("L", 7), ["3p", "3p", "فرماجة"]);
  assert.deepEqual(suggestedPieces("U", 7), ["3p", "3p", "3p", "فرماجة", "فرماجة"]);
  assert.deepEqual(suggestedPieces("normal", 4), ["3p", "1p"]);
  assert.deepEqual(suggestedPieces("normal", 1), ["1p"]);
});

test("a 3p piece growing from 150 to 170 cm scales the whole model by total length", () => {
  const result = calculateSalonScale(
    [
      { id: "piece-3p", name: "3p", lengthCm: 150 },
      { id: "piece-2p", name: "2p", lengthCm: 110 },
    ],
    { "piece-3p": "170", "piece-2p": "110" },
  );

  assert.equal(result.originalLength, 260);
  assert.equal(result.newLength, 280);
  assert.equal(result.ratio, 280 / 260);
  assert.ok(Math.abs(result.percentChange - (20 / 260) * 100) < 1e-10);
});

test("empty, zero, or negative new piece lengths never produce a price ratio", () => {
  const pieces = [
    { id: "piece-3p", name: "3p", lengthCm: 150 },
    { id: "piece-2p", name: "2p", lengthCm: 110 },
  ];
  for (const value of ["", "0", "-20"]) {
    const result = calculateSalonScale(pieces, {
      "piece-3p": value,
      "piece-2p": "110",
    });
    assert.equal(result.valid, false);
    assert.equal(result.ratio, 0);
  }
});

test("fixed materials stay constant while other materials and labor scale by the ratio", () => {
  const result = calculateSalonCost(
    [
      {
        key: "fabric",
        label: "القماش",
        quantity: 10,
        unit: "meter",
        unitPrice: 100,
        inventoryItemId: null,
        fixed: false,
      },
      {
        key: "legs",
        label: "الأرجل",
        quantity: 4,
        unit: "piece",
        unitPrice: 50,
        inventoryItemId: null,
        fixed: true,
      },
    ],
    1000,
    280 / 260,
  );

  assert.equal(result.materials[0].nextQuantity, 10 * (280 / 260));
  assert.equal(result.materials[0].costChange, (10 * (280 / 260) - 10) * 100);
  assert.equal(result.materials[1].nextQuantity, 4);
  assert.equal(result.materials[1].costChange, 0);
  assert.equal(result.laborBefore, 1000);
  assert.equal(result.laborAfter, 1000 * (280 / 260));
});

test("legacy models open with their saved lengths and material data intact", () => {
  const normalized = normalizeSalonModel(
    {
      id: "legacy",
      workshopId: "workshop",
      name: "فيرونا",
      type: "seven_seats",
      typeLabel: "",
      category: "",
      sofaType: "seven_seats",
      standardLengthCm: 320,
      standardWidthCm: 220,
      seatCount: 7,
      woodQuantity: "3",
      fabricQuantity: "0",
      foamQuantity: "0",
      glueQuantity: "0",
      agrafesQuantity: "0",
      laborCost: "1200",
      materialItems: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    [],
    [],
  );

  assert.equal(normalized.shape, "normal");
  assert.equal(normalized.seatCount, 7);
  assert.equal(normalized.pieces.length, 4);
  assert.ok(Math.abs(normalized.pieces.reduce((sum, piece) => sum + (piece.lengthCm ?? 0), 0) - 320) < 1e-10);
  assert.equal(normalized.materials[0]?.quantity, 3);
  assert.equal(normalized.materials[0]?.label, "الحطب");
});

test("linked material prices come from the current inventory cost", () => {
  const normalized = normalizeSalonModel(
    {
      id: "current-price",
      workshopId: "workshop",
      name: "فيرونا",
      type: "other",
      typeLabel: "عادي",
      category: "",
      sofaType: "normal",
      standardLengthCm: null,
      standardWidthCm: null,
      seatCount: 7,
      woodQuantity: "0",
      fabricQuantity: "0",
      foamQuantity: "0",
      glueQuantity: "0",
      agrafesQuantity: "0",
      laborCost: "0",
      components: [
        {
          id: "seat",
          name: "3p",
          defaultQuantity: 1,
          length: 150,
          lengthUnit: "cm",
          laborCost: 0,
          materialUse: [
            {
              materialKey: "inventory-stock",
              label: "قماش",
              quantity: 10,
              unit: "meter",
              inventoryItemId: "stock",
            },
          ],
        },
      ],
      materialItems: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    [{ id: "stock", name: "قماش", unit: "meter" }],
    [
      {
        materialKey: "inventory-stock",
        label: "قماش",
        unit: "meter",
        unitCost: "120",
        inventoryItemId: "stock",
      },
    ],
  );

  assert.equal(normalized.materials[0]?.unitPrice, 120);
});

test("missing material prices preserve quantities without inventing a total", () => {
  const result = calculateSalonCost(
    [
      {
        key: "custom",
        label: "مادة بلا سعر",
        quantity: 2,
        unit: "piece",
        unitPrice: null,
        inventoryItemId: null,
        fixed: false,
      },
    ],
    500,
    1.1,
  );

  assert.equal(result.materials[0]?.nextQuantity, 2.2);
  assert.equal(result.complete, false);
  assert.equal(result.totalAfter, 550);
});
