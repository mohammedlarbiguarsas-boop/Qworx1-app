import assert from "node:assert/strict";
import test from "node:test";
import {
  canClaimSelectedStageTask,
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
import { resolveTaskPrice } from "../src/lib/workshop-work.ts";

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

test("three selected stages progress through claims, completion, notifications, and saved pay", () => {
  const selectedKeys = ["carcass", "padding", "upholstery"];
  const planned = makeStageTaskPlan(
    selectOrderStages(configuredStages, [
      "carcass",
      "padding",
      "upholstery",
    ]) ?? [],
  );
  const taskByStage = new Map(
    planned.map((task) => [
      task.stageKey,
      {
        status: task.status,
        workerId: null,
        bookedFor: null,
      },
    ]),
  );
  assert.equal(taskByStage.has("sewing"), false);

  const taskStatuses = () =>
    [...taskByStage].map(([stageKey, task]) => ({
      stageKey,
      status: task.status,
    }));
  const mayClaim = (stageKey, workerRoles) => {
    const task = taskByStage.get(stageKey);
    assert.ok(task);
    const index = selectedKeys.indexOf(stageKey);
    return canClaimSelectedStageTask({
      selectedStageKeys: selectedKeys,
      targetStageKey: stageKey,
      taskStatus: task.status,
      workerId: task.workerId,
      bookedFor: task.bookedFor,
      workerRoles,
      priorStageStatuses: taskStatuses().filter(({ stageKey: key }) =>
        selectedKeys.slice(0, index).includes(key),
      ),
    });
  };
  const completionNotices = [];
  const paySnapshots = new Map(
    selectedKeys.map((stageKey, index) => {
      const snapshot = resolveTaskPrice({
        stagePrice: { basis: "unit", priceDzd: [8000, 5000, 10000][index] },
        units: 1,
      });
      return [stageKey, snapshot?.prices[0]];
    }),
  );
  const complete = (stageKey, stageLabel) => {
    const task = taskByStage.get(stageKey);
    assert.ok(task);
    task.status = "completed";
    const nextStage = nextSelectedStageKey(selectedKeys, stageKey);
    completionNotices.push(stageOwnerCompletionTitle(stageLabel, "أرينا · L"));
    if (nextStage) {
      taskByStage.get(nextStage).status = "available";
      completionNotices.push(stageReadyNotificationTitle());
    }
    return nextStage;
  };

  assert.equal(mayClaim("padding", ["padding"]), false, "waiting work cannot be claimed");
  assert.equal(mayClaim("carcass", ["padding"]), false, "wrong specialty cannot claim");
  assert.equal(mayClaim("carcass", ["carcass"]), true);
  assert.equal(
    canClaimSelectedStageTask({
      selectedStageKeys: selectedKeys,
      targetStageKey: "carcass",
      taskStatus: "available",
      workerId: "another-worker",
      bookedFor: null,
      workerRoles: ["carcass"],
      priorStageStatuses: [],
    }),
    false,
    "a task already claimed by someone else cannot be claimed again",
  );
  assert.equal(
    canClaimSelectedStageTask({
      selectedStageKeys: selectedKeys,
      targetStageKey: "carcass",
      taskStatus: "available",
      workerId: null,
      bookedFor: "2026-12-06",
      workerRoles: ["carcass"],
      priorStageStatuses: [],
    }),
    false,
    "a booked task cannot be claimed",
  );
  taskByStage.get("carcass").status = "inProgress";
  taskByStage.get("carcass").workerId = "worker-carcass";
  complete("carcass", "الهيكل");
  assert.equal(taskByStage.get("padding").status, "available");
  assert.equal(mayClaim("upholstery", ["upholstery"]), false);
  assert.equal(mayClaim("padding", ["padding"]), true);
  taskByStage.get("padding").status = "inProgress";
  taskByStage.get("padding").workerId = "worker-padding";
  complete("padding", "التبناج");
  assert.equal(taskByStage.get("upholstery").status, "available");
  assert.equal(mayClaim("upholstery", ["carcass"]), false);
  assert.equal(mayClaim("upholstery", ["upholstery"]), true);
  taskByStage.get("upholstery").status = "inProgress";
  taskByStage.get("upholstery").workerId = "worker-upholstery";
  complete("upholstery", "التنجيد والتركيب");

  assert.equal(taskByStage.get("upholstery").status, "completed");
  assert.equal(nextSelectedStageKey(selectedKeys, "upholstery"), null);
  assert.deepEqual(completionNotices, [
    "انتهت مرحلة الهيكل من طلبية أرينا · L",
    "طلبية جاهزة لمرحلتك",
    "انتهت مرحلة التبناج من طلبية أرينا · L",
    "طلبية جاهزة لمرحلتك",
    "انتهت مرحلة التنجيد والتركيب من طلبية أرينا · L",
  ]);
  assert.deepEqual([...paySnapshots], [
    ["carcass", 8000],
    ["padding", 5000],
    ["upholstery", 10000],
  ]);
  assert.equal(
    resolveTaskPrice({
      stagePrice: { basis: "unit", priceDzd: 99000 },
      units: 1,
    })?.prices[0],
    99000,
  );
  assert.equal(paySnapshots.get("carcass"), 8000, "saved task pay remains a snapshot");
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
