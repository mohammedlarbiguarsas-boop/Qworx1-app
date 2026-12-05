import test from "node:test";
import assert from "node:assert/strict";

import {
  applyPartnerDecision,
  canSewingWorkshopRespond,
  hasOrderSpecialty,
  selectOrderStageRoutes,
  shouldCreateMarketTask,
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

test("two or three selected specialties route only their chosen stages", () => {
  const configuredStages = [
    { key: "carcass", active: true },
    { key: "padding", active: true },
    { key: "upholstery", active: true },
  ];
  const selectedRoutes = [
    { stageKey: "carcass", destination: "market" },
    { stageKey: "upholstery", destination: "market" },
  ];
  const selected = selectOrderStageRoutes(configuredStages, selectedRoutes);

  assert.deepEqual(selected, selectedRoutes);
  assert.deepEqual(selected.map((route) => route.stageKey), ["carcass", "upholstery"]);
  assert.equal(shouldCreateMarketTask(selected[0]), true);
  assert.equal(shouldCreateMarketTask(selected[1]), true);
  assert.equal(
    shouldCreateMarketTask({
      stageKey: "sewing",
      destination: "sewing_partner",
    }),
    false,
  );
  assert.equal(
    selectOrderStageRoutes(configuredStages, [
      ...selectedRoutes,
      { stageKey: "padding", destination: "market" },
    ])?.length,
    3,
  );
});

test("each worker sees only market tasks for their selected specialty", () => {
  const tasks = [
    { stageKey: "carcass", destination: "market" },
    { stageKey: "upholstery", destination: "market" },
  ];
  const carpenter = { workshopRoles: ["carcass"] };
  const upholsterer = { workshopRoles: ["upholstery"] };

  assert.deepEqual(
    tasks
      .filter((task) => workerCanSeeMarketStage(carpenter, task.stageKey))
      .map((task) => task.stageKey),
    ["carcass"],
  );
  assert.deepEqual(
    tasks
      .filter((task) => workerCanSeeMarketStage(upholsterer, task.stageKey))
      .map((task) => task.stageKey),
    ["upholstery"],
  );
});

test("single-stage legacy requests work and unselected specialties are rejected", () => {
  const configuredStages = [
    { key: "carcass", active: true },
    { key: "upholstery", active: true },
  ];
  assert.deepEqual(
    selectOrderStageRoutes(configuredStages, [
      { stageKey: "carcass", destination: "market" },
    ]),
    [{ stageKey: "carcass", destination: "market" }],
  );
  assert.equal(hasOrderSpecialty(["تنجيد"]), true);
  assert.equal(hasOrderSpecialty(["", "   "]), false);
  assert.equal(selectOrderStageRoutes(configuredStages, [])?.length, 0);
});

test("selected stage routes must be active and must not repeat", () => {
  const configuredStages = [
    { key: "carcass", active: true },
    { key: "disabled", active: false },
  ];
  assert.equal(
    selectOrderStageRoutes(configuredStages, [
      { stageKey: "disabled", destination: "market" },
    ]),
    null,
  );
  assert.equal(
    selectOrderStageRoutes(configuredStages, [
      { stageKey: "carcass", destination: "market" },
      { stageKey: "carcass", destination: "worker" },
    ]),
    null,
  );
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
