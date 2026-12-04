import { clerkClient } from "@clerk/express";
import { eq, inArray, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";

import {
  db,
  qworxInventoryItems,
  qworxInventoryMovements,
  qworxMemberships,
  qworxProfiles,
  qworxSewingModelStagePrices,
  qworxSewingModels,
  qworxSewingOrderSteps,
  qworxSewingOrders,
  qworxTasks,
  qworxWorkshopMaterialCosts,
  qworxWorkshopModelItems,
  qworxWorkshopModelStagePrices,
  qworxWorkshopModels,
  qworxWorkshopOrders,
  qworxWorkshops,
} from "@workspace/db";
import {
  getDevTestLoginStatus,
  requireDevTestLoginEnabled,
} from "../lib/devTestLoginGuard";
import {
  devTestProfileForRole,
  devTestRoleDefinitions,
  parseDevTestRole,
  type DevTestRole,
} from "../lib/devTestLoginRoles";

const router: IRouter = Router();

function isSameOriginRequest(req: Request): boolean {
  const origin = req.get("origin");
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || req.get("host");
  if (!origin || !requestHost) return false;

  try {
    return new URL(origin).host === requestHost;
  } catch {
    return false;
  }
}

async function getOrCreateTestClerkUser(role: DevTestRole) {
  const externalId = `qworx-dev-test-${role}`;
  const existingUsers = await clerkClient.users.getUserList({
    externalId: [externalId],
    limit: 1,
  });
  const existingUser = existingUsers.data[0];

  if (existingUser) {
    if (existingUser.publicMetadata.qworxDevTestRole !== role) {
      throw new Error("Development test user role marker did not match.");
    }
    return existingUser;
  }

  const roleInfo = devTestRoleDefinitions[role];
  return clerkClient.users.createUser({
    externalId,
    emailAddress: [roleInfo.email],
    emailAddressIdentificationStatus: ["reserved"],
    firstName: roleInfo.name,
    publicMetadata: { qworxDevTestRole: role },
    skipPasswordRequirement: true,
  });
}

async function ensureQworxProfile(userId: string, role: DevTestRole) {
  const profileSeed = devTestProfileForRole(role);

  await db
    .insert(qworxProfiles)
    .values({
      id: userId,
      ...profileSeed,
    })
    .onConflictDoNothing();

  const [storedProfile] = await db
    .select({ role: qworxProfiles.role, name: qworxProfiles.name })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, userId));
  if (!storedProfile || storedProfile.role !== role) {
    throw new Error("Development test profile does not match its Clerk identity.");
  }

  return storedProfile;
}

async function ensureWorkshop(userId: string, role: "workshopOwner" | "sewing") {
  const profile = await ensureQworxProfile(userId, role);
  let [workshop] = await db
    .select()
    .from(qworxWorkshops)
    .where(eq(qworxWorkshops.ownerId, userId));
  if (!workshop) {
    await db
      .insert(qworxWorkshops)
      .values({
        ownerId: userId,
        name: profile.name,
        publicCode: `DEV-${role.toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`,
      })
      .onConflictDoNothing();
    [workshop] = await db
      .select()
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.ownerId, userId));
  }
  if (!workshop) throw new Error(`Could not prepare the development ${role} workshop.`);
  return workshop;
}

async function ensureDevelopmentIdentity(role: DevTestRole) {
  const user = await getOrCreateTestClerkUser(role);
  const profile = await ensureQworxProfile(user.id, role);
  if (role === "workshopOwner" || role === "sewing") {
    const workshop = await ensureWorkshop(user.id, role);
    return { user, profile, workshop };
  }
  return { user, profile, workshop: null };
}

async function ensureWorkerMemberships(workerId: string) {
  const [upholsteryOwner, sewingOwner] = await Promise.all([
    ensureDevelopmentIdentity("workshopOwner"),
    ensureDevelopmentIdentity("sewing"),
  ]);
  if (!upholsteryOwner.workshop || !sewingOwner.workshop) {
    throw new Error("Development workshops are not ready for worker membership.");
  }

  await db
    .insert(qworxMemberships)
    .values([
      { workshopId: upholsteryOwner.workshop.id, workerId },
      {
        workshopId: sewingOwner.workshop.id,
        workerId,
        sewingRoles: ["cutting", "padding", "sewing"],
        canConfirmSewingReceipt: true,
      },
    ])
    .onConflictDoNothing();
}

const seedIds = {
  wood: "d0000000-0000-4000-8000-000000000001",
  foam: "d0000000-0000-4000-8000-000000000002",
  fabric: "d0000000-0000-4000-8000-000000000003",
  modelClassic: "d0000000-0000-4000-8000-000000000011",
  modelCorner: "d0000000-0000-4000-8000-000000000012",
  modelClassicOrder: "d0000000-0000-4000-8000-000000000021",
  taskCarcass: [
    "d0000000-0000-4000-8000-000000000031",
    "d0000000-0000-4000-8000-000000000032",
    "d0000000-0000-4000-8000-000000000033",
  ],
  taskPadding: [
    "d0000000-0000-4000-8000-000000000034",
    "d0000000-0000-4000-8000-000000000035",
    "d0000000-0000-4000-8000-000000000036",
  ],
  taskAssembly: [
    "d0000000-0000-4000-8000-000000000037",
    "d0000000-0000-4000-8000-000000000038",
    "d0000000-0000-4000-8000-000000000039",
  ],
  batchCarcass: "d0000000-0000-4000-8000-000000000051",
  batchPadding: "d0000000-0000-4000-8000-000000000052",
  batchAssembly: "d0000000-0000-4000-8000-000000000053",
  sewingModel: "d0000000-0000-4000-8000-000000000041",
  sewingOrder: "d0000000-0000-4000-8000-000000000042",
} as const;

async function seedWorkshopOwnerData(workshopId: string) {
  const [existingInventory, existingModels, existingOrders, existingTasks] = await Promise.all([
    db
      .select({ id: qworxInventoryItems.id, workshopId: qworxInventoryItems.workshopId })
      .from(qworxInventoryItems)
      .where(inArray(qworxInventoryItems.id, [seedIds.wood, seedIds.foam, seedIds.fabric])),
    db
      .select({ id: qworxWorkshopModels.id, workshopId: qworxWorkshopModels.workshopId })
      .from(qworxWorkshopModels)
      .where(inArray(qworxWorkshopModels.id, [seedIds.modelClassic, seedIds.modelCorner])),
    db
      .select({ id: qworxWorkshopOrders.id, workshopId: qworxWorkshopOrders.workshopId })
      .from(qworxWorkshopOrders)
      .where(eq(qworxWorkshopOrders.id, seedIds.modelClassicOrder)),
    db
      .select({ id: qworxTasks.id, workshopId: qworxTasks.workshopId })
      .from(qworxTasks)
      .where(
        inArray(qworxTasks.id, [
          ...seedIds.taskCarcass,
          ...seedIds.taskPadding,
          ...seedIds.taskAssembly,
        ]),
      ),
  ]);
  if (
    [...existingInventory, ...existingModels, ...existingOrders, ...existingTasks].some(
      (row) => row.workshopId !== workshopId,
    )
  ) {
    throw new Error("A development seed record ID is owned by another workshop.");
  }

  const inventory = [
    {
      id: seedIds.wood,
      name: "خشب ميتبلاكس للاختبار",
      category: "wood",
      quantity: "40",
      unit: "لوح",
      unitCost: "2500",
      materialKey: "wood",
    },
    {
      id: seedIds.foam,
      name: "إسفنج للاختبار",
      category: "foam",
      quantity: "20",
      unit: "لوح",
      unitCost: "1500",
      materialKey: "foam",
    },
    {
      id: seedIds.fabric,
      name: "قماش للاختبار",
      category: "fabric",
      quantity: "100",
      unit: "متر",
      unitCost: "900",
      materialKey: "fabric",
    },
  ];
  for (const item of inventory) {
    await db
      .insert(qworxInventoryItems)
      .values({
        id: item.id,
        workshopId,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        minimumQuantity: "2",
      })
      .onConflictDoNothing();
    await db
      .insert(qworxWorkshopMaterialCosts)
      .values({
        workshopId,
        materialKey: item.materialKey,
        label: item.name,
        unit: item.unit,
        unitCost: item.unitCost,
        inventoryItemId: item.id,
      })
      .onConflictDoUpdate({
        target: [qworxWorkshopMaterialCosts.workshopId, qworxWorkshopMaterialCosts.materialKey],
        set: { unitCost: item.unitCost, inventoryItemId: item.id, label: item.name },
      });
    await db
      .insert(qworxInventoryMovements)
      .values({
        workshopId,
        itemId: item.id,
        kind: "in",
        quantity: item.quantity,
        note: "رصيد بيانات الاختبار",
        referenceType: "dev-test-seed",
        referenceId: `qworx-dev-seed:${item.id}`,
      })
      .onConflictDoNothing();
  }

  const models = [
    {
      id: seedIds.modelClassic,
      name: "فيرونا اختبار",
      type: "seven_seats",
      typeLabel: "",
      sofaType: "normal",
      seatCount: 7,
      laborCost: "17000",
      pieces: [
        { id: "test-1p-a", name: "1p", length: 55 },
        { id: "test-1p-b", name: "1p", length: 55 },
        { id: "test-2p", name: "2p", length: 110 },
        { id: "test-3p", name: "3p", length: 165 },
      ],
      stagePrices: [
        ["carcass", 8000],
        ["padding", 5000],
        ["assembly", 4000],
      ] as const,
    },
    {
      id: seedIds.modelCorner,
      name: "زاوية لونا اختبار",
      type: "corner_l",
      typeLabel: "",
      sofaType: "L",
      seatCount: 7,
      laborCost: "20000",
      pieces: [
        { id: "test-corner-3p-a", name: "3p", length: 170 },
        { id: "test-corner-3p-b", name: "3p", length: 170 },
        { id: "test-corner", name: "فرماجة", length: 60 },
      ],
      stagePrices: [
        ["carcass", 9000],
        ["padding", 6000],
        ["assembly", 5000],
      ] as const,
    },
  ];
  for (const model of models) {
    const items = [
      { materialId: seedIds.wood, quantity: "3", materialKey: "wood" },
      { materialId: seedIds.foam, quantity: "4", materialKey: "foam" },
      { materialId: seedIds.fabric, quantity: "18", materialKey: "fabric" },
    ];
    const components = model.pieces.map((piece, index) => ({
      id: piece.id,
      name: piece.name,
      defaultQuantity: 1,
      length: piece.length,
      lengthUnit: "cm" as const,
      laborCost: index === 0 ? Number(model.laborCost) : 0,
      materialUse:
        index === 0
          ? items.map((item) => {
              const inventoryItem = inventory.find((entry) => entry.id === item.materialId);
              return {
                materialKey: item.materialKey,
                label: inventoryItem?.name ?? item.materialKey,
                quantity: Number(item.quantity),
                unit: inventoryItem?.unit ?? "piece",
                scaleWithLength: true,
                inventoryItemId: item.materialId,
              };
            })
          : [],
    }));
    await db
      .insert(qworxWorkshopModels)
      .values({
        workshopId,
        id: model.id,
        name: model.name,
        type: model.type,
        typeLabel: model.typeLabel,
        sofaType: model.sofaType,
        seatCount: model.seatCount,
        laborCost: model.laborCost,
        category: "صالون",
        components,
      })
      .onConflictDoUpdate({
        target: qworxWorkshopModels.id,
        set: {
          name: model.name,
          type: model.type,
          typeLabel: model.typeLabel,
          sofaType: model.sofaType,
          seatCount: model.seatCount,
          laborCost: model.laborCost,
          category: "صالون",
          components,
        },
      });
    await db
      .insert(qworxWorkshopModelItems)
      .values(items.map(({ materialId, quantity }) => ({ modelId: model.id, materialId, quantity })))
      .onConflictDoUpdate({
        target: [qworxWorkshopModelItems.modelId, qworxWorkshopModelItems.materialId],
        set: { quantity: sql`excluded.quantity` },
      });

    for (const [stageKey, priceDzd] of model.stagePrices) {
      await db
        .insert(qworxWorkshopModelStagePrices)
        .values({ modelId: model.id, stageKey, basis: "unit", priceDzd })
        .onConflictDoUpdate({
          target: [qworxWorkshopModelStagePrices.modelId, qworxWorkshopModelStagePrices.stageKey],
          set: { basis: "unit", priceDzd },
        });
    }
  }

  await db
    .insert(qworxWorkshopOrders)
    .values({
      id: seedIds.modelClassicOrder,
      workshopId,
      title: "طلبية اختبار · فيرونا 3 وحدات",
      customerName: "زبون الاختبار",
      modelName: "فيرونا اختبار",
      workshopModelId: seedIds.modelClassic,
      shape: "7 مقاعد",
      dimensions: "قياس تجريبي",
      specialty: "تنجيد",
      quantity: "3",
      productUnit: "صالون",
      totalAmount: "210000",
      depositAmount: "50000",
      status: "available",
      assignmentMode: "open",
    })
    .onConflictDoNothing();

  for (const { ids, batchId, stage, payDzd } of [
    {
      ids: seedIds.taskCarcass,
      batchId: seedIds.batchCarcass,
      stage: "carcass",
      payDzd: 8000,
    },
    {
      ids: seedIds.taskPadding,
      batchId: seedIds.batchPadding,
      stage: "padding",
      payDzd: 5000,
    },
    {
      ids: seedIds.taskAssembly,
      batchId: seedIds.batchAssembly,
      stage: "assembly",
      payDzd: 4000,
    },
  ]) {
    await db
      .insert(qworxTasks)
      .values(
        ids.map((id, index) => ({
          id,
          batchId,
          workshopId,
          title: `طلبية الاختبار · ${stage}`,
          stage,
          status: "available",
          payDzd,
          workMode: "market",
          pricingBasis: "unit",
          unitNumber: index + 1,
          unitCount: ids.length,
          workshopOrderId: seedIds.modelClassicOrder,
          workshopModelId: seedIds.modelClassic,
        })),
      )
      .onConflictDoNothing();
  }
}

async function seedSewingOwnerData(workshopId: string) {
  const [existingModels, existingOrders] = await Promise.all([
    db
      .select({ id: qworxSewingModels.id, workshopId: qworxSewingModels.workshopId })
      .from(qworxSewingModels)
      .where(eq(qworxSewingModels.id, seedIds.sewingModel)),
    db
      .select({ id: qworxSewingOrders.id, workshopId: qworxSewingOrders.workshopId })
      .from(qworxSewingOrders)
      .where(eq(qworxSewingOrders.id, seedIds.sewingOrder)),
  ]);
  if ([...existingModels, ...existingOrders].some((row) => row.workshopId !== workshopId)) {
    throw new Error("A development sewing seed record ID is owned by another workshop.");
  }

  await db
    .insert(qworxSewingModels)
    .values({
      id: seedIds.sewingModel,
      workshopId,
      name: "موديل خياطة اختبار",
      shape: "7 مقاعد",
      dimensions: "3 قطع",
      fabricLengthMeters: "18",
      requiresPadding: true,
    })
    .onConflictDoNothing();

  for (const [stageKey, priceDzd] of [
    ["cutting", 5000],
    ["padding", 3500],
    ["sewing", 7000],
  ] as const) {
    await db
      .insert(qworxSewingModelStagePrices)
      .values({ modelId: seedIds.sewingModel, stageKey, basis: "unit", priceDzd })
      .onConflictDoUpdate({
        target: [qworxSewingModelStagePrices.modelId, qworxSewingModelStagePrices.stageKey],
        set: { basis: "unit", priceDzd },
      });
  }

  await db
    .insert(qworxSewingOrders)
    .values({
      id: seedIds.sewingOrder,
      workshopId,
      modelId: seedIds.sewingModel,
      title: "طلبية خياطة اختبار",
      modelName: "موديل خياطة اختبار",
      shape: "7 مقاعد",
      dimensions: "3 قطع",
      quantity: "1",
      fabricLengthMeters: "18",
      requiresPadding: true,
      currentStage: "cutting",
      status: "available",
    })
    .onConflictDoNothing();
  await db
    .insert(qworxSewingOrderSteps)
    .values(
      ["cutting", "padding", "sewing"].map((stage) => ({
        orderId: seedIds.sewingOrder,
        workshopId,
        stage,
        status: "available",
      })),
    )
    .onConflictDoNothing();
}

async function seedDevelopmentTestData() {
  const [upholsteryOwner, sewingOwner, worker] = await Promise.all([
    ensureDevelopmentIdentity("workshopOwner"),
    ensureDevelopmentIdentity("sewing"),
    ensureDevelopmentIdentity("worker"),
  ]);
  if (!upholsteryOwner.workshop || !sewingOwner.workshop) {
    throw new Error("Development test workshops are not ready.");
  }
  await ensureWorkerMemberships(worker.user.id);
  await seedWorkshopOwnerData(upholsteryOwner.workshop.id);
  await seedSewingOwnerData(sewingOwner.workshop.id);
}

router.get("/qworx/dev-test-login/status", getDevTestLoginStatus);

router.post(
  "/qworx/dev-test-login",
  requireDevTestLoginEnabled,
  async (req: Request, res: Response): Promise<void> => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: "Same-origin request required" });
      return;
    }

    const role = parseDevTestRole(req.body);
    if (!role) {
      res.status(400).json({ error: "Choose a supported development test role." });
      return;
    }

    try {
      const { user } = await ensureDevelopmentIdentity(role);
      if (role === "worker") await ensureWorkerMemberships(user.id);
      const signInToken = await clerkClient.signInTokens.createSignInToken({
        userId: user.id,
        expiresInSeconds: 300,
      });

      res.set("Cache-Control", "no-store");
      res.json({ ticket: signInToken.token, role });
    } catch (error) {
      req.log.error({ err: error, role }, "Could not issue a Qworx development test login.");
      res.status(503).json({ error: "Could not prepare this development test account." });
    }
  },
);

router.post(
  "/qworx/dev-test-login/seed",
  requireDevTestLoginEnabled,
  async (req: Request, res: Response): Promise<void> => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: "Same-origin request required" });
      return;
    }

    try {
      await seedDevelopmentTestData();
      res.set("Cache-Control", "no-store");
      res.json({ seeded: true, message: "بيانات الاختبار جاهزة ويمكن إعادة إنشاءها بأمان." });
    } catch (error) {
      req.log.error({ err: error }, "Could not seed Qworx development test data.");
      res.status(503).json({ error: "Could not prepare the development test data." });
    }
  },
);

export default router;
