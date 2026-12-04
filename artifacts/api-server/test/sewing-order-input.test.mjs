import assert from "node:assert/strict";
import test from "node:test";

import { normalizeSewingOrderInput } from "../src/lib/sewing-order-input.ts";

test("sewing orders accept blank details and use safe defaults", () => {
  assert.deepEqual(
    normalizeSewingOrderInput({
      title: "",
      modelName: "",
      quantity: "",
    }),
    {
      title: "طلب خياطة",
      modelName: "طلب خياطة",
      quantity: 1,
    },
  );
});

test("a catalog model can supply a title while free-form fields stay optional", () => {
  assert.deepEqual(
    normalizeSewingOrderInput({
      title: "",
      modelName: "",
      selectedModelName: "فيرونا",
      quantity: undefined,
    }),
    {
      title: "فيرونا",
      modelName: "فيرونا",
      quantity: 1,
    },
  );
});

test("sewing order quantity defaults when blank or zero and rejects invalid ranges", () => {
  assert.equal(normalizeSewingOrderInput({ quantity: null })?.quantity, 1);
  assert.equal(normalizeSewingOrderInput({ quantity: 0 })?.quantity, 1);
  assert.equal(normalizeSewingOrderInput({ quantity: -1 }), null);
  assert.equal(normalizeSewingOrderInput({ quantity: 100_001 }), null);
});
