import assert from "node:assert/strict";
import test from "node:test";

import { isOpenWorkshopOrderStatus } from "../src/lib/workshop-order-status.ts";

test("only available and active production orders count as open", () => {
  assert.equal(isOpenWorkshopOrderStatus("available"), true);
  assert.equal(isOpenWorkshopOrderStatus("reserved"), true);
  assert.equal(isOpenWorkshopOrderStatus("inProgress"), true);
  assert.equal(isOpenWorkshopOrderStatus("awaitingAcceptance"), true);
  assert.equal(isOpenWorkshopOrderStatus("awaitingFabric"), true);
});

test("completed, cancelled, closed, and unknown statuses are not counted as open", () => {
  for (const status of ["completed", "cancelled", "canceled", "closed", "archived", "", undefined]) {
    assert.equal(isOpenWorkshopOrderStatus(status), false, `${status} must not count as open`);
  }
});
