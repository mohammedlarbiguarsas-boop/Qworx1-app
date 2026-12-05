import assert from "node:assert/strict";
import test from "node:test";

import {
  allocateTaskPrice,
  canManageWorkshop,
  canWorkerUseWorkshop,
  getWorkshopStages,
  payrollPeriodFor,
  resolveTaskPrice,
  validateWorkshopStages,
  workModeAllows,
} from "../src/lib/workshop-work.ts";
import { QworxActionBody } from "../../../lib/api-zod/src/generated/api.ts";

test("workshop settings accept ordered custom stages and preserve an explicit empty workflow", () => {
  const stages = validateWorkshopStages([
    {
      key: "finish",
      label: "التشطيب",
      position: 1,
      active: true,
      workMode: "assigned",
    },
    {
      key: "custom_cut",
      label: "القص",
      position: 0,
      active: true,
      workMode: "self_report",
    },
  ]);
  assert.deepEqual(
    stages?.map((stage) => stage.key),
    ["custom_cut", "finish"],
  );
  assert.equal(
    validateWorkshopStages([
      {
        key: "same",
        label: "A",
        position: 0,
        active: true,
        workMode: "market",
      },
      {
        key: "same",
        label: "B",
        position: 1,
        active: true,
        workMode: "market",
      },
    ]),
    null,
  );
  assert.deepEqual(getWorkshopStages({ stages: [] }), []);
  assert.ok(getWorkshopStages(null).some((stage) => stage.key === "carcass"));
  assert.deepEqual(getWorkshopStages(null, false), []);
});

test("each configured work mode permits only its matching operation", () => {
  assert.equal(workModeAllows("market", "claim"), true);
  assert.equal(workModeAllows("market", "create_market"), true);
  assert.equal(workModeAllows("market", "assign"), false);
  assert.equal(workModeAllows("assigned", "assign"), true);
  assert.equal(workModeAllows("assigned", "claim"), false);
  assert.equal(workModeAllows("self_report", "self_report"), true);
  assert.equal(workModeAllows("self_report", "claim"), false);
  assert.equal(workModeAllows("owner_record", "owner_record"), true);
  assert.equal(workModeAllows("owner_record", "self_report"), false);
});

test("price snapshots prefer model overrides and distribute order prices exactly", () => {
  assert.deepEqual(allocateTaskPrice("unit", 750, 3), [750, 750, 750]);
  assert.deepEqual(allocateTaskPrice("order", 1000, 3), [333.34, 333.33, 333.33]);
  assert.deepEqual(allocateTaskPrice("unit", 1500.5, 2), [1500.5, 1500.5]);
  assert.deepEqual(allocateTaskPrice("order", 1000.01, 3), [333.34, 333.34, 333.33]);
  assert.equal(allocateTaskPrice("unit", 1000.001, 1), null);
  const savedSnapshot = resolveTaskPrice({
    stagePrice: { basis: "unit", priceDzd: 500 },
    modelPrice: { basis: "unit", priceDzd: 800 },
    units: 2,
  });
  assert.deepEqual(savedSnapshot, { basis: "unit", prices: [800, 800] });
  assert.deepEqual(
    resolveTaskPrice({
      stagePrice: { basis: "unit", priceDzd: 900 },
      units: 2,
    }),
    { basis: "unit", prices: [900, 900] },
  );
  assert.deepEqual(savedSnapshot?.prices, [800, 800]);
  assert.deepEqual(
    resolveTaskPrice({
      stagePrice: { basis: "unit", priceDzd: 500 },
      manualPriceDzd: 1100,
      units: 2,
    }),
    { basis: "manual", prices: [550, 550] },
  );
  assert.equal(
    resolveTaskPrice({
      stagePrice: { basis: "manual", priceDzd: 0 },
      units: 1,
    }),
    null,
  );
});

test("the generated OpenAPI action validator accepts fractional DZD values and opaque action fields", () => {
  const parsed = QworxActionBody.parse({
    action: "saveWorkshopStagePrice",
    data: {
      stageKey: "carcass",
      priceDzd: 1500.5,
      futureActionField: "preserved",
    },
  });
  assert.equal(parsed.data["priceDzd"], 1500.5);
  assert.equal(parsed.data["futureActionField"], "preserved");
});

test("weekly, biweekly, and monthly payroll periods include work across historical periods", () => {
  const weekly = { payrollPeriod: "weekly", payrollStartDay: 6 };
  assert.equal(
    payrollPeriodFor("2026-06-05T12:00:00.000Z", weekly)?.key,
    "weekly:2026-05-30",
  );
  assert.equal(
    payrollPeriodFor("2026-06-06T12:00:00.000Z", weekly)?.key,
    "weekly:2026-06-06",
  );
  const biweekly = { payrollPeriod: "biweekly", payrollStartDay: 6 };
  assert.equal(
    payrollPeriodFor("2026-06-05T12:00:00.000Z", biweekly)?.key,
    "biweekly:2026-05-30",
  );
  assert.equal(
    payrollPeriodFor("2026-06-12T12:00:00.000Z", biweekly)?.key,
    "biweekly:2026-05-30",
  );
  assert.equal(
    payrollPeriodFor("2026-06-20T12:00:00.000Z", biweekly)?.key,
    "biweekly:2026-06-13",
  );
  assert.equal(
    payrollPeriodFor("2026-06-30T12:00:00.000Z", { payrollPeriod: "monthly" })
      ?.key,
    "monthly:2026-06-01",
  );
});

test("workshop owner and worker authorization does not cross workshop boundaries", () => {
  assert.equal(canManageWorkshop("owner-a", "owner-a"), true);
  assert.equal(canManageWorkshop("owner-a", "owner-b"), false);
  assert.equal(
    canWorkerUseWorkshop({
      profileRole: "worker",
      workerId: "worker-a",
      membershipWorkerId: "worker-a",
      workshopId: "workshop-a",
      membershipWorkshopId: "workshop-a",
    }),
    true,
  );
  assert.equal(
    canWorkerUseWorkshop({
      profileRole: "worker",
      workerId: "worker-a",
      membershipWorkerId: "worker-a",
      workshopId: "workshop-a",
      membershipWorkshopId: "workshop-b",
    }),
    false,
  );
  assert.equal(
    canWorkerUseWorkshop({
      profileRole: "customer",
      workerId: "worker-a",
      membershipWorkerId: "worker-a",
      workshopId: "workshop-a",
      membershipWorkshopId: "workshop-a",
    }),
    false,
  );
});
