import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateComponentConsumption,
  calculateCustomSalePrice,
  convertMaterialQuantity,
  getRequiredMaterialQuantity,
  hasSufficientMaterialStock,
} from "../src/lib/sofa-calculator.ts";

const model = {
  components: [
    {
      id: "seat",
      name: "مقعد",
      defaultQuantity: 1,
      length: 100,
      lengthUnit: "cm",
      laborCost: 20,
      materialUse: [{ materialKey: "fabric", quantity: 10, unit: "meter" }],
    },
  ],
};

const materialCosts = [
  {
    id: "fabric-cost",
    workshopId: "workshop",
    materialKey: "fabric",
    label: "القماش",
    unit: "meter",
    unitCost: "100",
    inventoryItemId: "fabric-stock",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

test("zero or negative part length falls back to standard consumption, not free materials", () => {
  for (const length of [0, -25]) {
    const result = calculateComponentConsumption(
      model,
      [
        {
          id: `selected-${length}`,
          componentId: "seat",
          quantity: 2,
          length,
          lengthUnit: "cm",
        },
      ],
      materialCosts,
    );

    assert.equal(result.materials.get("fabric")?.quantity, 20);
    assert.equal(result.laborCost, 40);
  }
});

test("stock sufficiency compares stock with the converted required quantity", () => {
  const convertedQuantity = convertMaterialQuantity(125, "cm", "meter");
  const requiredQuantity = getRequiredMaterialQuantity(125, convertedQuantity);

  assert.equal(requiredQuantity, 1.25);
  assert.equal(hasSufficientMaterialStock(1.25, requiredQuantity), true);
  assert.equal(hasSufficientMaterialStock(1.24, requiredQuantity), false);
  assert.equal(hasSufficientMaterialStock(null, requiredQuantity), null);
});

test("custom sale price does not apply a negative margin", () => {
  const result = calculateCustomSalePrice({
    materialsTotal: 800,
    laborCost: 200,
    marginPercent: -15,
  });

  assert.equal(result.trueCost, 1000);
  assert.equal(result.suggestedSale, 1000);
  assert.equal(result.salePrice, 1000);
  assert.equal(result.profit, 0);
});
