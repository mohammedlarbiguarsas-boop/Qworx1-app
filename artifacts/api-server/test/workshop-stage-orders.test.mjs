import assert from "node:assert/strict";
import test from "node:test";
import {
  makeStageTaskPlan,
  nextSelectedStageKey,
  projectStageOrderSummary,
  projectWorkerStageTask,
  selectOrderStages,
  stageOwnerCompletionTitle,
  stageReadyNotificationTitle,
  workerCanSeeStage,
  workerIdsForStage,
} from "../src/lib/workshop-stage-orders.ts";
import { deriveWorkshopOrderMaterials } from "../src/lib/workshop-model-order-materials.ts";

const configuredStages = [
  { key: "carcass", label: "الهيكل", position: 0, active: true },
  { key: "padding", label: "التبناج", position: 1, active: true },
  { key: "upholstery", label: "التنجيد والتركيب", position: 2, active: true },
  { key: "sewing", label: "الخياطة", position: 3, active: false },
];

test("selected stages create one ready task followed by waiting tasks", () => {
  const stages = selectOrderStages(configuredStages, [
    "upholstery",
    "padding",
    "carcass",
  ]);
  assert.deepEqual(
    makeStageTaskPlan(stages ?? []),
    [
      { stageKey: "carcass", status: "available" },
      { stageKey: "padding", status: "waiting" },
      { stageKey: "upholstery", status: "waiting" },
    ],
  );
});

test("selected stages skip unselected stages when advancing", () => {
  const selected = selectOrderStages(configuredStages, ["carcass", "upholstery"]);
  assert.deepEqual(selected?.map((stage) => stage.key), ["carcass", "upholstery"]);
  assert.equal(nextSelectedStageKey(["carcass", "upholstery"], "carcass"), "upholstery");
  assert.equal(nextSelectedStageKey(["carcass", "upholstery"], "upholstery"), null);
  assert.equal(stageOwnerCompletionTitle("الهيكل", "أرينا · L"), "انتهت مرحلة الهيكل من طلبية أرينا · L");
  assert.equal(stageReadyNotificationTitle(), "طلبية جاهزة لمرحلتك");
});

test("inactive, duplicated, and empty selections are rejected", () => {
  assert.equal(selectOrderStages(configuredStages, []), null);
  assert.equal(selectOrderStages(configuredStages, ["sewing"]), null);
  assert.equal(selectOrderStages(configuredStages, ["carcass", "carcass"]), null);
});

test("workers see and claim only stages assigned to their membership", () => {
  const unassigned = { workerId: "worker-none", workshopRoles: [] };
  const carpenter = { workerId: "worker-carpenter", workshopRoles: ["carcass"] };
  assert.equal(workerCanSeeStage(unassigned, "carcass"), false);
  assert.equal(workerCanSeeStage(carpenter, "carcass"), true);
  assert.equal(workerCanSeeStage(carpenter, "padding"), false);
  assert.deepEqual(workerIdsForStage([unassigned, carpenter], "carcass"), [
    "worker-carpenter",
  ]);
});

test("worker task projection excludes all order-private fields", () => {
  const task = {
    id: "task-1",
    workshopId: "workshop-1",
    title: "أرينا · L",
    stage: "carcass",
    workerId: null,
    status: "available",
    workshopOrderId: "private-order-id",
    customerName: "زبون سري",
    totalAmount: 50000,
    materials: [{ itemName: "خشب" }],
    notes: "ملاحظة خاصة",
    events: [{ note: "حدث خاص" }],
  };
  const view = projectWorkerStageTask(
    task,
    projectStageOrderSummary({
      modelName: "أرينا",
      shape: "L",
      dimensions: "3p · 160 سم",
      priority: "urgent",
    }),
  );
  assert.deepEqual(view.orderSummary, {
    salonName: "أرينا",
    typeName: "L",
    dimensions: "3p · 160 سم",
    priority: "urgent",
  });
  for (const forbidden of [
    "customerName",
    "customerPhone",
    "customerAddress",
    "totalAmount",
    "depositAmount",
    "payDzd",
    "materials",
    "notes",
    "events",
    "workshopOrderId",
  ]) {
    assert.equal(forbidden in view, false, `${forbidden} must not reach the worker`);
  }
});

test("model inventory requirements are calculated from saved variant materials", () => {
  const materials = deriveWorkshopOrderMaterials({
    model: {
      components: [
        {
          defaultQuantity: 2,
          materialUse: [
            { materialKey: "inventory_wood-1", quantity: 1.5 },
          ],
        },
      ],
    },
    modelItems: [],
    inventory: [
      { id: "wood-1", name: "خشب", category: "خشب", unit: "لوح" },
    ],
    costs: [],
    quantity: 3,
  });
  assert.deepEqual(materials, [
    {
      inventoryItemId: "wood-1",
      itemName: "خشب",
      category: "خشب",
      unit: "لوح",
      quantity: 9,
    },
  ]);
});
