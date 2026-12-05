import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateSalonCost,
  calculateSalonScale,
  normalizeSalonModel,
  reconcileSalonCornerPieces,
  suggestedPieces,
} from "../src/lib/simple-salon.ts";

test("all five shapes require only their corner pieces, independently of seats", () => {
  assert.deepEqual(suggestedPieces("normal", 1), []);
  assert.deepEqual(suggestedPieces("normal", 18), []);
  assert.deepEqual(suggestedPieces("L", 2), ["فرماجة"]);
  assert.deepEqual(suggestedPieces("L_madouna", 11), ["مادونة"]);
  assert.deepEqual(suggestedPieces("U", 6), ["فرماجة", "فرماجة"]);
  assert.deepEqual(suggestedPieces("U_madouna", 20), ["مادونة", "مادونة"]);
});

test("corner reconciliation preserves custom pieces and lengths while swapping the required type", () => {
  const existing = [
    { id: "custom", name: "1p", length: "145" },
    { id: "corner", name: "فرماجة", length: "62", requiredCorner: true },
  ];
  const updated = reconcileSalonCornerPieces("U_madouna", existing, (name) => ({
    id: `new-${name}`,
    name,
    length: "",
    requiredCorner: true,
  }));
  assert.deepEqual(updated.map((piece) => piece.name), ["1p", "مادونة", "مادونة"]);
  assert.equal(updated[0].length, "145");
  assert.equal(updated[1].length, "62");
  assert.equal(updated[1].requiredCorner, true);
  assert.equal(updated[2].length, "");
});

test("the five shape variants retain varied free seat counts and user-defined piece counts", () => {
  const cases = [
    { sofaType: "normal", seats: 12, names: ["1p"] },
    { sofaType: "L", seats: 3, names: ["فرماجة", "1p"] },
    { sofaType: "L_madouna", seats: 9, names: ["مادونة", "1p", "2p"] },
    { sofaType: "U", seats: 14, names: ["فرماجة", "فرماجة", "3p"] },
    { sofaType: "U_madouna", seats: 22, names: ["مادونة", "مادونة", "2p", "3p"] },
  ];
  for (const [index, item] of cases.entries()) {
    const normalized = normalizeSalonModel(
      {
        id: `variant-${index}`,
        workshopId: "workshop",
        name: "موديل",
        type: item.sofaType.startsWith("L") ? "corner_l" : item.sofaType.startsWith("U") ? "corner_u" : "other",
        typeLabel: item.sofaType,
        category: "",
        sofaType: item.sofaType,
        standardLengthCm: null,
        standardWidthCm: null,
        seatCount: item.seats,
        woodQuantity: "0",
        fabricQuantity: "0",
        foamQuantity: "0",
        glueQuantity: "0",
        agrafesQuantity: "0",
        laborCost: "0",
        components: item.names.map((name, pieceIndex) => ({
          id: `piece-${pieceIndex}`,
          name,
          defaultQuantity: 1,
          length: 100 + pieceIndex,
          lengthUnit: "cm",
          laborCost: 0,
          materialUse: [],
        })),
        materialItems: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      [],
      [],
    );
    assert.equal(normalized.shape, item.sofaType);
    assert.equal(normalized.seatCount, item.seats);
    assert.deepEqual(normalized.pieces.map((piece) => piece.name), item.names);
  }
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
  assert.equal(result.hasNewLengths, true);
  assert.equal(result.ratio, 280 / 260);
  assert.ok(Math.abs(result.percentChange - (20 / 260) * 100) < 1e-10);
});

test("blank new lengths leave their pieces unchanged and require at least one entered length", () => {
  const pieces = [
    { id: "piece-3p", name: "3p", lengthCm: 150 },
    { id: "corner", name: "فرماجة", lengthCm: 60 },
  ];
  const untouched = calculateSalonScale(pieces, { "piece-3p": "", corner: "   " });
  assert.equal(untouched.hasNewLengths, false);
  assert.equal(untouched.newLength, 210);
  assert.equal(untouched.valid, false);

  const oneChanged = calculateSalonScale(pieces, { "piece-3p": "170", corner: "" });
  assert.equal(oneChanged.hasNewLengths, true);
  assert.equal(oneChanged.newLength, 230);
  assert.equal(oneChanged.ratio, 230 / 210);
  assert.equal(oneChanged.valid, true);
});

test("models without saved current lengths cannot produce calculator results", () => {
  const result = calculateSalonScale(
    [
      { id: "piece-3p", name: "3p", lengthCm: null },
      { id: "corner", name: "فرماجة", lengthCm: 60 },
    ],
    { "piece-3p": "170" },
  );
  assert.equal(result.hasNewLengths, true);
  assert.equal(result.valid, false);
  assert.equal(result.ratio, 0);
});

test("both framaġa and madouna lengths contribute to the calculator ratio", () => {
  for (const cornerName of ["فرماجة", "مادونة"]) {
    const result = calculateSalonScale(
      [
        { id: "three-seat", name: "3p", lengthCm: 150 },
        { id: "corner", name: cornerName, lengthCm: 60 },
        { id: "two-seat", name: "2p", lengthCm: 110 },
      ],
      { "three-seat": 170, corner: 60, "two-seat": 110 },
    );
    assert.equal(result.originalLength, 320);
    assert.equal(result.newLength, 340);
    assert.equal(result.ratio, 340 / 320);
  }
});

test("zero or negative new piece lengths never produce a price ratio", () => {
  const pieces = [
    { id: "piece-3p", name: "3p", lengthCm: 150 },
    { id: "piece-2p", name: "2p", lengthCm: 110 },
  ];
  for (const value of ["0", "-20"]) {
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

test("fractional labor wages stay fractional when scaled", () => {
  const result = calculateSalonCost([], 1500.5, 1.1);
  assert.equal(result.laborBefore, 1500.5);
  assert.ok(Math.abs(result.laborAfter - 1650.55) < 1e-9);
  assert.ok(Math.abs(result.totalAfter - 1650.55) < 1e-9);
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
