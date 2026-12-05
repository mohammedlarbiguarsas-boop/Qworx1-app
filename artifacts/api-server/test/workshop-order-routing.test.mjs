import test from "node:test";
import assert from "node:assert/strict";

import {
  applyPartnerDecision,
  canSewingWorkshopRespond,
  workerCanClaimStage,
  workerCanSeeMarketStage,
} from "../src/lib/workshop-order-routing.ts";

test("workers only see and claim market stages included in their membership", () => {
  const membership = {
    workshopRoles: ["carcass", "assembly"],
    sewingRoles: ["cutting"],
  };

  assert.equal(workerCanSeeMarketStage(membership, "carcass"), true);
  assert.equal(workerCanSeeMarketStage(membership, "cutting"), true);
  assert.equal(workerCanSeeMarketStage(membership, "upholstery"), false);
  assert.equal(workerCanClaimStage(membership, "upholstery"), false);
});

test("workers with no configured stages cannot see or claim market work", () => {
  assert.equal(workerCanSeeMarketStage({ workshopRoles: [], sewingRoles: [] }, "carcass"), false);
  assert.equal(workerCanClaimStage(undefined, "carcass"), false);
});

test("partner acceptance and rejection update only the matching pending stage", () => {
  const pending = [{
    stageKey: "sewing",
    destination: "sewing_partner",
    sewingOrderId: "sew-1",
    partnerStatus: "pending",
  }];

  assert.deepEqual(
    applyPartnerDecision(pending, {
      stageKey: "sewing",
      sewingOrderId: "sew-1",
      accepted: true,
    }),
    [{ ...pending[0], partnerStatus: "accepted" }],
  );
  assert.deepEqual(
    applyPartnerDecision(pending, {
      stageKey: "sewing",
      sewingOrderId: "sew-1",
      accepted: false,
      reason: "الورشة ممتلئة",
    }),
    [{ ...pending[0], partnerStatus: "rejected", rejectionReason: "الورشة ممتلئة" }],
  );
  assert.equal(
    applyPartnerDecision(pending, {
      stageKey: "assembly",
      sewingOrderId: "sew-1",
      accepted: false,
    }),
    null,
  );
});

test("only the linked sewing workshop owner can accept or reject a pending order", () => {
  const awaiting = { workshopId: "sewing-a", status: "awaitingAcceptance" };
  assert.equal(canSewingWorkshopRespond(awaiting, "sewing-a"), true);
  assert.equal(canSewingWorkshopRespond(awaiting, "sewing-b"), false);
  assert.equal(
    canSewingWorkshopRespond({ workshopId: "sewing-a", status: "available" }, "sewing-a"),
    false,
  );
});
