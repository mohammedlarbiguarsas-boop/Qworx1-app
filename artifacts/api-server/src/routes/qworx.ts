import { getAuth } from "@clerk/express";
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  db,
  qworxApplications,
  qworxInvites,
  qworxMemberships,
  qworxNotifications,
  qworxInventoryItems,
  qworxInventoryMovements,
  qworxPurchaseOrders,
  qworxSupplierOffers,
  qworxSupplierProducts,
  qworxSupplierDebts,
  qworxSupplierInvoices,
  qworxSupplierInvoiceItems,
  qworxSupplierPayables,
  qworxSupplierMoneyMovements,
  qworxWorkshopSuppliers,
  qworxPosts,
  qworxPostComments,
  qworxPostCommentLikes,
  qworxPostLikes,
  qworxProfiles,
  qworxReviews,
  qworxTasks,
  qworxWorkshops,
  qworxSavedProfiles,
  qworxFollows,
  qworxStories,
  qworxStoryReports,
  qworxStoryViews,
  qworxSupportRequests,
  qworxWorkshopDebts,
  qworxWorkshopMoneyMovements,
  qworxWorkshopSalons,
  qworxWorkshopModels,
  qworxWorkshopModelItems,
  qworxWorkshopMaterialCosts,
  qworxWorkshopSales,
  qworxWorkshopOrders,
  qworxWorkshopOrderMaterials,
  qworxWorkshopOrderEvents,
  qworxSewingModels,
  qworxWorkshopPartners,
  qworxSewingOrders,
  qworxSewingOrderSteps,
  qworxSewingWeeklyEntries,
  qworxTransporterCodes,
  qworxTransportTrips,
  qworxTransportTripEvents,
  qworxShowroomInventory,
  qworxShowroomInventoryMovements,
  qworxShowroomOrders,
  qworxShowroomMoneyMovements,
  qworxShowroomDebts,
  qworxWorkshopSettings,
  qworxWorkshopStagePrices,
  qworxWorkshopModelStagePrices,
  qworxSewingModelStagePrices,
} from "@workspace/db";
import {
  GetWorkshopOrderTrackingParams,
  GetWorkshopOrderTrackingResponse,
  GetPublicWorkshopGalleryResponse,
  GetQworxNotificationsResponse,
  QworxActionBody,
  QworxActionResponse,
  GetQworxStateResponse,
} from "@workspace/api-zod";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";
import { qworxStateWriteRateLimit, trackingRateLimit } from "../lib/rateLimits";
import {
  canManageWorkshop,
  canWorkerUseWorkshop,
  getWorkshopStages,
  isPayrollPeriod,
  isPricingBasis,
  payrollPeriodFor,
  resolveTaskPrice,
  validateWorkshopStages,
  workModeAllows,
  type WorkshopPayrollSettings,
} from "../lib/workshop-work";
import { normalizeSewingOrderInput } from "../lib/sewing-order-input";
import { normalizeWorkshopOrderMaterials } from "../lib/workshop-order-materials";
import {
  makeStageTaskPlan,
  canClaimSelectedStageTask,
  nextSelectedStageKey,
  projectStageOrderSummary,
  projectWorkerStageTask,
  selectOrderStages,
  stageOwnerCompletionTitle,
  stageReadyNotificationTitle,
  workerCanSeeStage,
  workerIdsForStage,
} from "../lib/workshop-stage-orders";
import { deriveWorkshopOrderMaterials } from "../lib/workshop-model-order-materials";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();
const text = (value: unknown, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const isValidWorkshopUnit = (value: string) =>
  value.length > 0 && value.length <= 24 && !/[\u0000-\u001f]/.test(value);
type WorkshopOrderRow = typeof qworxWorkshopOrders.$inferSelect & {
  workshopName?: string;
};
const workerWorkshopOrderView = (order: WorkshopOrderRow) => ({
  id: order.id,
  workshopId: order.workshopId,
  workshopName: order.workshopName,
  title: order.title,
  modelName: order.modelName,
  shape: order.shape,
  dimensions: order.dimensions,
  specialty: order.specialty,
  notes: order.notes,
  deliveryDate: order.deliveryDate,
  priority: order.priority,
  assignmentMode: order.assignmentMode,
  status: order.status,
  workerId: order.workerId,
  quantity: order.quantity,
  productUnit: order.productUnit,
  producedQuantity: order.producedQuantity,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
});
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
const profileDetailsFor = (
  role: string,
  value: unknown,
  current: Record<string, unknown> = {},
): Record<string, unknown> => {
  if (
    value !== undefined &&
    (!value || typeof value !== "object" || Array.isArray(value))
  ) {
    throw new Error("Invalid professional profile details");
  }
  const supplied =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const next = { ...current };
  if (supplied["availability"] !== undefined) {
    const availability = supplied["availability"];
    if (!["available", "busy", "unavailable"].includes(String(availability))) {
      throw new Error("Invalid profile availability");
    }
    next["availability"] = availability;
  }
  if (supplied["onboardingStage"] !== undefined) {
    const stage = supplied["onboardingStage"];
    if (!["profile", "models", "complete"].includes(String(stage))) {
      throw new Error("Invalid onboarding stage");
    }
    next["onboardingStage"] = stage;
  }
  if (role === "transporter") {
    if (supplied["vehicleType"] !== undefined)
      next["vehicleType"] = text(supplied["vehicleType"], 80);
    if (supplied["loadCapacity"] !== undefined)
      next["loadCapacity"] = text(supplied["loadCapacity"], 80);
    if (supplied["regularRoutes"] !== undefined) {
      if (!Array.isArray(supplied["regularRoutes"]))
        throw new Error("Invalid transport routes");
      next["regularRoutes"] = supplied["regularRoutes"]
        .filter((route): route is string => typeof route === "string")
        .map((route) => text(route, 100))
        .filter(Boolean)
        .slice(0, 12);
    }
    const listFields = [
      ["coverageWilayas", 69, 80],
      ["transportDirections", 4, 20],
      ["transportServices", 2, 30],
      ["transportDays", 7, 20],
    ] as const;
    for (const [key, maximum, itemLength] of listFields) {
      if (supplied[key] === undefined) continue;
      const values = supplied[key];
      if (
        !Array.isArray(values) ||
        values.some((item) => typeof item !== "string")
      ) {
        throw new Error(`Invalid transporter ${key}`);
      }
      const unique = [
        ...new Set(
          values
            .map((item) => text(item, itemLength))
            .map((item) =>
              key === "transportDirections"
                ? ((
                    {
                      شرق: "east",
                      غرب: "west",
                      شمال: "north",
                      جنوب: "south",
                    } as Record<string, string>
                  )[item] ?? item)
                : item,
            )
            .filter(Boolean),
        ),
      ];
      if (unique.length > maximum)
        throw new Error(`Too many transporter ${key}`);
      if (
        key === "transportDirections" &&
        unique.some((item) => !validTransportDirections.has(item))
      ) {
        throw new Error("Invalid transporter directions");
      }
      if (
        key === "transportServices" &&
        unique.some((item) => !["daily", "weekly"].includes(item))
      ) {
        throw new Error("Invalid transporter services");
      }
      if (
        key === "transportDays" &&
        unique.some((item) => !validTransportDays.has(item))
      ) {
        throw new Error("Invalid transporter work days");
      }
      next[key] = unique;
    }
  }
  if (role === "showroom" && supplied["showroomCategories"] !== undefined) {
    if (!Array.isArray(supplied["showroomCategories"]))
      throw new Error("Invalid showroom categories");
    next["showroomCategories"] = supplied["showroomCategories"]
      .filter((category): category is string => typeof category === "string")
      .map((category) => text(category, 60))
      .filter(Boolean)
      .slice(0, 12);
  }
  if (role === "worker" && supplied["experienceYears"] !== undefined) {
    next["experienceYears"] = text(supplied["experienceYears"], 20);
  }
  if (
    ["workshopOwner", "sewing", "showroom"].includes(role) &&
    supplied["publicWorks"] !== undefined
  ) {
    if (!Array.isArray(supplied["publicWorks"]))
      throw new Error("Invalid public work samples");
    const seen = new Set<string>();
    next["publicWorks"] = supplied["publicWorks"]
      .filter(
        (work): work is Record<string, unknown> =>
          Boolean(work) && typeof work === "object" && !Array.isArray(work),
      )
      .map((work) => {
        const id = text(work["id"], 80);
        const title = text(work["title"], 120);
        const category = text(work["category"], 80);
        const mediaUrl = text(work["mediaUrl"], 500);
        const createdAtValue = text(work["createdAt"], 40);
        const description = text(work["description"], 500);
        const dimensions = text(work["dimensions"], 120);
        const suitableFabric = text(work["suitableFabric"], 120);
        const colorsValue = work["availableColors"];
        if (colorsValue !== undefined && !Array.isArray(colorsValue)) {
          throw new Error("Invalid public work colors");
        }
        const availableColors = Array.isArray(colorsValue)
          ? colorsValue
              .filter((color): color is string => typeof color === "string")
              .map((color) => text(color, 40))
              .filter(Boolean)
              .slice(0, 20)
          : [];
        const createdAt = Number.isNaN(Date.parse(createdAtValue))
          ? new Date().toISOString()
          : new Date(createdAtValue).toISOString();
        if (
          !id ||
          !title ||
          !category ||
          !mediaUrl.startsWith("/objects/") ||
          seen.has(id)
        ) {
          throw new Error(
            "Public work samples require unique IDs, titles, categories, and stored images",
          );
        }
        seen.add(id);
        return {
          id,
          title,
          category,
          mediaUrl,
          createdAt,
          ...(description ? { description } : {}),
          ...(dimensions ? { dimensions } : {}),
          ...(suitableFabric ? { suitableFabric } : {}),
          ...(availableColors.length ? { availableColors } : {}),
        };
      })
      .slice(0, 40);
  }
  return next;
};
const supplierOfferCategory = (value: string) => {
  const normalized = value.toLowerCase();
  if (/fabric|cloth|leather|قماش|جلد/.test(normalized)) return "fabric";
  if (/foam|اسفنج|إسفنج/.test(normalized)) return "foam";
  if (/wood|خشب/.test(normalized)) return "wood";
  return "accessories";
};
const supplierOfferUnit = (value: string) => {
  const normalized = value.toLowerCase();
  if (/meter|metre|متر|\/m/.test(normalized)) return "meter";
  if (/board|لوح/.test(normalized)) return "board";
  if (/box|علبة/.test(normalized)) return "box";
  if (/bag|كيس/.test(normalized)) return "bag";
  if (/liter|litre|لتر/.test(normalized)) return "liter";
  if (/roll|لفة|رول/.test(normalized)) return "roll";
  if (/kg|كغ|كيلو/.test(normalized)) return "kg";
  return "piece";
};
const debtReminderChecks = new Map<string, number>();
const socialLinkKeys = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "website",
] as const;
const supplierCategories = new Set([
  "fabric",
  "foam",
  "wood",
  "accessories",
  "general",
]);
const supplierPaymentTerms = new Set(["cash", "credit", "deposit"]);
const demoWorkshopOwnerId = "qworx-demo-workshop-owner";
const demoWorkshopCode = "WRK-34-TEST";
const demoMaterials = [
  {
    name: "تجريبي - قماش بوكليه",
    category: "fabric",
    unit: "meter",
    unitPrice: "500.00",
    supplierQuantity: "30.00",
    deliveryQuantity: 2,
    workshopOpeningQuantity: "3.00",
  },
  {
    name: "تجريبي - إسفنج",
    category: "foam",
    unit: "piece",
    unitPrice: "800.00",
    supplierQuantity: "20.00",
    deliveryQuantity: 1,
    workshopOpeningQuantity: "2.00",
  },
] as const;

class SupplierStockConflict extends Error {}

type SupplierInvoiceLineInput = { offerId: string; quantity: number };

function stableUuid(value: string) {
  const bytes = createHash("sha256").update(value).digest().subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function prepareSupplierDemo(supplierId: string) {
  return db.transaction(async (tx) => {
    const [supplier] = await tx
      .select({
        storeName: qworxProfiles.storeName,
        name: qworxProfiles.name,
      })
      .from(qworxProfiles)
      .where(eq(qworxProfiles.id, supplierId))
      .for("update");
    if (!supplier) throw new Error("Supplier profile missing");
    const [demoProfile] = await tx
      .insert(qworxProfiles)
      .values({
        id: demoWorkshopOwnerId,
        role: "workshopOwner",
        name: "ورشة Qworx التجريبية",
        storeName: "ورشة Qworx التجريبية",
        city: "الجزائر",
        bio: "حساب اختبار آمن لتجربة ربط الموردين والفواتير.",
      })
      .onConflictDoUpdate({
        target: qworxProfiles.id,
        setWhere: eq(qworxProfiles.role, "workshopOwner"),
        set: {
          name: "ورشة Qworx التجريبية",
          storeName: "ورشة Qworx التجريبية",
          city: "الجزائر",
        },
      })
      .returning({ id: qworxProfiles.id });
    if (!demoProfile)
      throw new Error("Reserved demo account already has a different role");
    await tx
      .insert(qworxWorkshops)
      .values({
        ownerId: demoWorkshopOwnerId,
        name: "ورشة Qworx التجريبية",
        publicCode: demoWorkshopCode,
      })
      .onConflictDoNothing();
    const [workshop] = await tx
      .select()
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.publicCode, demoWorkshopCode));
    if (!workshop || workshop.ownerId !== demoWorkshopOwnerId) {
      throw new Error("Reserved demo workshop code is already in use");
    }

    const offers = [];
    for (const material of demoMaterials) {
      const [existingInventory] = await tx
        .select({ id: qworxInventoryItems.id })
        .from(qworxInventoryItems)
        .where(
          and(
            eq(qworxInventoryItems.workshopId, workshop.id),
            eq(qworxInventoryItems.name, material.name),
            eq(qworxInventoryItems.category, material.category),
            eq(qworxInventoryItems.unit, material.unit),
          ),
        );
      if (!existingInventory) {
        await tx.insert(qworxInventoryItems).values({
          workshopId: workshop.id,
          name: material.name,
          category: material.category,
          unit: material.unit,
          quantity: material.workshopOpeningQuantity,
          minimumQuantity: "0",
        });
      }
      let [offer] = await tx
        .select()
        .from(qworxSupplierOffers)
        .where(
          and(
            eq(qworxSupplierOffers.supplierId, supplierId),
            eq(qworxSupplierOffers.materialName, material.name),
            eq(qworxSupplierOffers.category, material.category),
            eq(qworxSupplierOffers.unit, material.unit),
          ),
        );
      if (!offer) {
        [offer] = await tx
          .insert(qworxSupplierOffers)
          .values({
            supplierId,
            supplierName: supplier.storeName || supplier.name,
            materialName: material.name,
            category: material.category,
            unit: material.unit,
            unitPrice: material.unitPrice,
            quantity: material.supplierQuantity,
          })
          .returning();
      }
      offers.push(offer);
    }
    await tx
      .insert(qworxWorkshopSuppliers)
      .values({
        workshopId: workshop.id,
        supplierId,
      })
      .onConflictDoNothing();
    return { workshop, offers };
  });
}

function validWorkshopCode(value: string) {
  return /^WRK-(?:[A-F0-9]{10}|34-TEST)$/.test(value);
}

async function createLinkedSupplierInvoice(input: {
  supplierId: string;
  workshopId: string;
  invoiceNumber: string;
  idempotencyKey: string;
  description: string;
  paymentMode: "cash" | "credit";
  dueDate: string | null;
  lines: SupplierInvoiceLineInput[];
}) {
  return db.transaction(async (tx) => {
    const [existingRequest] = await tx
      .select()
      .from(qworxSupplierInvoices)
      .where(
        and(
          eq(qworxSupplierInvoices.supplierId, input.supplierId),
          eq(qworxSupplierInvoices.idempotencyKey, input.idempotencyKey),
        ),
      )
      .for("update");
    if (existingRequest)
      return { kind: "duplicate" as const, invoice: existingRequest };

    const [workshop] = await tx
      .select()
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.id, input.workshopId))
      .for("update");
    if (!workshop) return { kind: "workshop_missing" as const };

    const [relation] = await tx
      .select({ id: qworxWorkshopSuppliers.id })
      .from(qworxWorkshopSuppliers)
      .where(
        and(
          eq(qworxWorkshopSuppliers.workshopId, input.workshopId),
          eq(qworxWorkshopSuppliers.supplierId, input.supplierId),
        ),
      );
    if (!relation) return { kind: "not_linked" as const };

    const [sameNumber] = await tx
      .select({ id: qworxSupplierInvoices.id })
      .from(qworxSupplierInvoices)
      .where(
        and(
          eq(qworxSupplierInvoices.supplierId, input.supplierId),
          eq(qworxSupplierInvoices.workshopId, input.workshopId),
          eq(qworxSupplierInvoices.invoiceNumber, input.invoiceNumber),
        ),
      );
    if (sameNumber) return { kind: "invoice_number_conflict" as const };

    const prepared: Array<{
      offer: typeof qworxSupplierOffers.$inferSelect;
      quantity: number;
      totalAmount: number;
    }> = [];
    let totalCents = 0;
    for (const line of input.lines) {
      const [offer] = await tx
        .select()
        .from(qworxSupplierOffers)
        .where(
          and(
            eq(qworxSupplierOffers.id, line.offerId),
            eq(qworxSupplierOffers.supplierId, input.supplierId),
          ),
        )
        .for("update");
      if (!offer) return { kind: "offer_missing" as const };
      const [reservation] = await tx
        .select({
          quantity: sql<string>`coalesce(sum(${qworxPurchaseOrders.quantity}), 0)`,
        })
        .from(qworxPurchaseOrders)
        .where(
          and(
            eq(qworxPurchaseOrders.offerId, offer.id),
            inArray(qworxPurchaseOrders.status, [
              "preparing",
              "pending",
              "confirmed",
            ]),
          ),
        );
      if (
        Number(offer.quantity) - Number(reservation?.quantity ?? 0) <
        line.quantity
      ) {
        return {
          kind: "stock_conflict" as const,
          materialName: offer.materialName,
        };
      }
      const lineCents = Math.round(
        Number(offer.unitPrice) * line.quantity * 100,
      );
      if (!Number.isSafeInteger(lineCents) || lineCents <= 0) {
        return { kind: "invalid_total" as const };
      }
      totalCents += lineCents;
      prepared.push({
        offer,
        quantity: line.quantity,
        totalAmount: lineCents / 100,
      });
    }
    const totalAmount = totalCents / 100;
    if (!isValidMoney(totalAmount)) return { kind: "invalid_total" as const };
    const description =
      input.description ||
      prepared.map(({ offer }) => offer.materialName).join("، ");
    const paidAmount = input.paymentMode === "cash" ? totalAmount : 0;
    const [invoice] = await tx
      .insert(qworxSupplierInvoices)
      .values({
        supplierId: input.supplierId,
        workshopId: workshop.id,
        invoiceNumber: input.invoiceNumber,
        idempotencyKey: input.idempotencyKey,
        customerName: workshop.name,
        description,
        totalAmount: totalAmount.toFixed(2),
        paidAmount: paidAmount.toFixed(2),
        paymentMode: input.paymentMode,
        dueDate: input.paymentMode === "credit" ? input.dueDate : null,
      })
      .onConflictDoNothing()
      .returning();
    if (!invoice) {
      const [byKey] = await tx
        .select()
        .from(qworxSupplierInvoices)
        .where(
          and(
            eq(qworxSupplierInvoices.supplierId, input.supplierId),
            eq(qworxSupplierInvoices.idempotencyKey, input.idempotencyKey),
          ),
        );
      return byKey
        ? { kind: "duplicate" as const, invoice: byKey }
        : { kind: "invoice_number_conflict" as const };
    }

    const movements = new Map<
      string,
      { itemId: string; name: string; quantity: number }
    >();
    for (const { offer, quantity, totalAmount: lineTotal } of prepared) {
      const [updatedOffer] = await tx
        .update(qworxSupplierOffers)
        .set({
          quantity: sql`${qworxSupplierOffers.quantity} - ${quantity}`,
        })
        .where(
          and(
            eq(qworxSupplierOffers.id, offer.id),
            eq(qworxSupplierOffers.supplierId, input.supplierId),
            gte(qworxSupplierOffers.quantity, quantity.toFixed(2)),
          ),
        )
        .returning();
      if (!updatedOffer) throw new SupplierStockConflict();
      if (offer.productId) {
        await tx
          .update(qworxSupplierProducts)
          .set({
            quantity: updatedOffer.quantity,
            availability:
              Number(updatedOffer.quantity) > 0 ? "inStock" : "limited",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSupplierProducts.id, offer.productId),
              eq(qworxSupplierProducts.supplierId, input.supplierId),
            ),
          );
      }
      await tx.insert(qworxSupplierInvoiceItems).values({
        invoiceId: invoice.id,
        offerId: offer.id,
        productId: offer.productId,
        materialName: offer.materialName,
        category: offer.category,
        unit: offer.unit,
        quantity: quantity.toFixed(2),
        unitPrice: offer.unitPrice,
        totalAmount: lineTotal.toFixed(2),
      });

      const [existingItem] = await tx
        .select()
        .from(qworxInventoryItems)
        .where(
          and(
            eq(qworxInventoryItems.workshopId, workshop.id),
            sql`lower(${qworxInventoryItems.name}) = lower(${offer.materialName})`,
            eq(qworxInventoryItems.category, offer.category),
            eq(qworxInventoryItems.unit, offer.unit),
          ),
        )
        .for("update");
      const [inventoryItem] = existingItem
        ? await tx
            .update(qworxInventoryItems)
            .set({
              quantity: sql`${qworxInventoryItems.quantity} + ${quantity}`,
            })
            .where(
              and(
                eq(qworxInventoryItems.id, existingItem.id),
                eq(qworxInventoryItems.workshopId, workshop.id),
              ),
            )
            .returning()
        : await tx
            .insert(qworxInventoryItems)
            .values({
              workshopId: workshop.id,
              name: offer.materialName,
              category: offer.category,
              unit: offer.unit,
              quantity: quantity.toFixed(2),
              minimumQuantity: "0",
            })
            .returning();
      const priorMovement = movements.get(inventoryItem.id);
      movements.set(inventoryItem.id, {
        itemId: inventoryItem.id,
        name: inventoryItem.name,
        quantity: (priorMovement?.quantity ?? 0) + quantity,
      });
    }
    await tx.insert(qworxInventoryMovements).values(
      [...movements.values()].map((movement) => ({
        workshopId: workshop.id,
        itemId: movement.itemId,
        kind: "purchase",
        quantity: movement.quantity.toFixed(2),
        note: `فاتورة ${invoice.invoiceNumber} من ${prepared[0]?.offer.supplierName ?? "المورد"}`,
        referenceType: "supplier_invoice",
        referenceId: invoice.id,
      })),
    );

    if (input.paymentMode === "credit") {
      const note = `فاتورة ${invoice.invoiceNumber} من ${prepared[0]?.offer.supplierName ?? "المورد"}`;
      const [supplierDebt] = await tx
        .insert(qworxSupplierDebts)
        .values({
          supplierId: input.supplierId,
          workshopId: workshop.id,
          invoiceId: invoice.id,
          amount: totalAmount.toFixed(2),
          paidAmount: "0",
          note,
          dueDate: input.dueDate,
        })
        .returning();
      const [workshopDebt] = await tx
        .insert(qworxWorkshopDebts)
        .values({
          workshopId: workshop.id,
          counterpartyName: prepared[0]?.offer.supplierName ?? "المورد",
          counterpartyType: "supplier",
          direction: "payable",
          supplierDebtId: supplierDebt.id,
          invoiceId: invoice.id,
          amount: totalAmount.toFixed(2),
          paidAmount: "0",
          dueDate: input.dueDate!,
          note,
        })
        .returning();
      await tx
        .update(qworxSupplierDebts)
        .set({ workshopDebtId: workshopDebt.id })
        .where(eq(qworxSupplierDebts.id, supplierDebt.id));
    } else {
      const supplierName = prepared[0]?.offer.supplierName ?? "المورد";
      await tx.insert(qworxSupplierMoneyMovements).values({
        supplierId: input.supplierId,
        kind: "income",
        amount: totalAmount.toFixed(2),
        reason: `فاتورة ${invoice.invoiceNumber} · ${workshop.name}`,
        referenceType: "supplier_invoice",
        referenceId: invoice.id,
      });
      await tx.insert(qworxWorkshopMoneyMovements).values({
        workshopId: workshop.id,
        kind: "expense",
        amount: totalAmount.toFixed(2),
        reason: `فاتورة ${invoice.invoiceNumber} · ${supplierName}`,
        movementDate: currentAlgiersDate(),
        sourceType: "supplier_invoice",
        sourceId: invoice.id,
      });
    }
    await tx.insert(qworxNotifications).values({
      recipientUserId: workshop.ownerId,
      recipientRole: "workshopOwner",
      actorName: prepared[0]?.offer.supplierName ?? "المورد",
      kind: "supplier_invoice",
      title: "تم استلام توريد جديد",
      body: `فاتورة ${invoice.invoiceNumber} · ${description} · ${totalAmount.toFixed(2)} دج`,
      href: "/management/inventory",
    });
    return { kind: "created" as const, invoice };
  });
}

async function cancelLinkedSupplierInvoice(
  supplierId: string,
  invoiceId: string,
) {
  return db.transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(qworxSupplierInvoices)
      .where(
        and(
          eq(qworxSupplierInvoices.id, invoiceId),
          eq(qworxSupplierInvoices.supplierId, supplierId),
        ),
      )
      .for("update");
    if (!invoice) return { kind: "invoice_missing" as const };
    if (invoice.status === "cancelled")
      return { kind: "already_cancelled" as const };
    if (!invoice.workshopId) return { kind: "not_linked" as const };

    const [workshop] = await tx
      .select()
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.id, invoice.workshopId))
      .for("update");
    if (!workshop) return { kind: "workshop_missing" as const };
    const [supplier] = await tx
      .select({
        name: qworxProfiles.name,
        storeName: qworxProfiles.storeName,
      })
      .from(qworxProfiles)
      .where(eq(qworxProfiles.id, supplierId));
    if (!supplier) return { kind: "invoice_missing" as const };
    const lines = await tx
      .select()
      .from(qworxSupplierInvoiceItems)
      .where(eq(qworxSupplierInvoiceItems.invoiceId, invoice.id));
    if (!lines.length) return { kind: "stock_conflict" as const };

    const offerReturns = new Map<
      string,
      {
        offer: typeof qworxSupplierOffers.$inferSelect | null;
        materialName: string;
        category: string;
        unit: string;
        unitPrice: string;
        quantity: number;
      }
    >();
    const inventoryReturns = new Map<
      string,
      {
        item: typeof qworxInventoryItems.$inferSelect;
        quantity: number;
      }
    >();
    for (const line of lines) {
      const materialKey = `material:${line.materialName.toLocaleLowerCase()}:${line.category}:${line.unit}`;
      let offer: typeof qworxSupplierOffers.$inferSelect | undefined;
      if (line.offerId) {
        [offer] = await tx
          .select()
          .from(qworxSupplierOffers)
          .where(
            and(
              eq(qworxSupplierOffers.id, line.offerId),
              eq(qworxSupplierOffers.supplierId, supplierId),
            ),
          )
          .for("update");
      }
      if (!offer) {
        [offer] = await tx
          .select()
          .from(qworxSupplierOffers)
          .where(
            and(
              eq(qworxSupplierOffers.supplierId, supplierId),
              eq(qworxSupplierOffers.materialName, line.materialName),
              eq(qworxSupplierOffers.category, line.category),
              eq(qworxSupplierOffers.unit, line.unit),
            ),
          )
          .for("update")
          .limit(1);
      }
      const offerKey = offer?.id ?? materialKey;
      let offerReturn = offerReturns.get(offerKey);
      if (!offerReturn) {
        offerReturn = {
          offer: offer ?? null,
          materialName: line.materialName,
          category: line.category,
          unit: line.unit,
          unitPrice: line.unitPrice,
          quantity: 0,
        };
        offerReturns.set(offerKey, offerReturn);
      }
      offerReturn.quantity += Number(line.quantity);

      const [item] = await tx
        .select()
        .from(qworxInventoryItems)
        .where(
          and(
            eq(qworxInventoryItems.workshopId, workshop.id),
            sql`lower(${qworxInventoryItems.name}) = lower(${line.materialName})`,
            eq(qworxInventoryItems.category, line.category),
            eq(qworxInventoryItems.unit, line.unit),
          ),
        )
        .for("update")
        .limit(1);
      if (!item) return { kind: "stock_conflict" as const };
      const inventoryReturn = inventoryReturns.get(item.id) ?? {
        item,
        quantity: 0,
      };
      inventoryReturn.quantity += Number(line.quantity);
      inventoryReturns.set(item.id, inventoryReturn);
    }
    if (
      [...inventoryReturns.values()].some(
        ({ item, quantity }) => Number(item.quantity) < quantity,
      )
    ) {
      return { kind: "stock_conflict" as const };
    }

    for (const {
      offer,
      materialName,
      category,
      unit,
      unitPrice,
      quantity,
    } of offerReturns.values()) {
      const [updatedOffer] = offer
        ? await tx
            .update(qworxSupplierOffers)
            .set({
              quantity: sql`${qworxSupplierOffers.quantity} + ${quantity.toFixed(2)}`,
            })
            .where(
              and(
                eq(qworxSupplierOffers.id, offer.id),
                eq(qworxSupplierOffers.supplierId, supplierId),
              ),
            )
            .returning()
        : await tx
            .insert(qworxSupplierOffers)
            .values({
              supplierId,
              supplierName: supplier.storeName || supplier.name,
              materialName,
              category,
              unit,
              unitPrice,
              quantity: quantity.toFixed(2),
            })
            .returning();
      if (offer?.productId && updatedOffer) {
        await tx
          .update(qworxSupplierProducts)
          .set({
            quantity: updatedOffer.quantity,
            availability:
              Number(updatedOffer.quantity) > 0 ? "inStock" : "limited",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSupplierProducts.id, offer.productId),
              eq(qworxSupplierProducts.supplierId, supplierId),
            ),
          );
      }
    }
    for (const { item, quantity } of inventoryReturns.values()) {
      await tx
        .update(qworxInventoryItems)
        .set({
          quantity: sql`${qworxInventoryItems.quantity} - ${quantity.toFixed(2)}`,
        })
        .where(
          and(
            eq(qworxInventoryItems.id, item.id),
            eq(qworxInventoryItems.workshopId, workshop.id),
            gte(qworxInventoryItems.quantity, quantity.toFixed(2)),
          ),
        );
      await tx.insert(qworxInventoryMovements).values({
        workshopId: workshop.id,
        itemId: item.id,
        kind: "supplier_return",
        quantity: quantity.toFixed(2),
        note: `إلغاء فاتورة ${invoice.invoiceNumber} · إرجاع إلى المورد`,
        referenceType: "supplier_invoice_cancel",
        referenceId: `cancel:${invoice.id}:${item.id}`,
      });
    }

    const paidAmount = Number(invoice.paidAmount);
    if (paidAmount > 0) {
      await tx.insert(qworxSupplierMoneyMovements).values({
        supplierId,
        kind: "expense",
        amount: paidAmount.toFixed(2),
        reason: `عكس قبض فاتورة ملغاة ${invoice.invoiceNumber}`,
        referenceType: "supplier_invoice_cancel",
        referenceId: invoice.id,
      });
      await tx.insert(qworxWorkshopMoneyMovements).values({
        workshopId: workshop.id,
        kind: "income",
        amount: paidAmount.toFixed(2),
        reason: `عكس دفع فاتورة ملغاة ${invoice.invoiceNumber}`,
        movementDate: currentAlgiersDate(),
        sourceType: "supplier_invoice_cancel",
        sourceId: invoice.id,
      });
    }

    await tx
      .delete(qworxSupplierDebts)
      .where(
        and(
          eq(qworxSupplierDebts.supplierId, supplierId),
          eq(qworxSupplierDebts.invoiceId, invoice.id),
        ),
      );
    await tx
      .delete(qworxWorkshopDebts)
      .where(
        and(
          eq(qworxWorkshopDebts.workshopId, workshop.id),
          eq(qworxWorkshopDebts.invoiceId, invoice.id),
        ),
      );
    if (invoice.purchaseOrderId) {
      await tx
        .update(qworxPurchaseOrders)
        .set({ status: "cancelled" })
        .where(eq(qworxPurchaseOrders.id, invoice.purchaseOrderId));
    }
    const [cancelledInvoice] = await tx
      .update(qworxSupplierInvoices)
      .set({
        status: "cancelled",
        cancelledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(qworxSupplierInvoices.id, invoice.id),
          ne(qworxSupplierInvoices.status, "cancelled"),
        ),
      )
      .returning();
    if (!cancelledInvoice) return { kind: "already_cancelled" as const };
    return { kind: "cancelled" as const, invoice: cancelledInvoice };
  });
}

async function clearSupplierDemoData(supplierId: string) {
  return db.transaction(async (tx) => {
    const [supplier] = await tx
      .select({ role: qworxProfiles.role })
      .from(qworxProfiles)
      .where(eq(qworxProfiles.id, supplierId))
      .for("update");
    if (supplier?.role !== "supplier")
      return { kind: "supplier_missing" as const };

    const [demoWorkshop] = await tx
      .select()
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.publicCode, demoWorkshopCode))
      .for("update");
    if (demoWorkshop && demoWorkshop.ownerId !== demoWorkshopOwnerId) {
      return { kind: "reserved_code_conflict" as const };
    }
    const demoKey = stableUuid(`qworx-supplier-demo:${supplierId}`);
    const demoInvoices = demoWorkshop
      ? await tx
          .select()
          .from(qworxSupplierInvoices)
          .where(and(eq(qworxSupplierInvoices.workshopId, demoWorkshop.id)))
          .for("update")
      : await tx
          .select()
          .from(qworxSupplierInvoices)
          .where(
            and(
              eq(qworxSupplierInvoices.supplierId, supplierId),
              eq(qworxSupplierInvoices.idempotencyKey, demoKey),
            ),
          )
          .for("update");
    const invoiceIds = demoInvoices.map((invoice) => invoice.id);
    const debtRows = invoiceIds.length
      ? await tx
          .select()
          .from(qworxSupplierDebts)
          .where(inArray(qworxSupplierDebts.invoiceId, invoiceIds))
          .for("update")
      : [];
    const linkedSuppliers = demoWorkshop
      ? await tx
          .select({ supplierId: qworxWorkshopSuppliers.supplierId })
          .from(qworxWorkshopSuppliers)
          .where(eq(qworxWorkshopSuppliers.workshopId, demoWorkshop.id))
      : [];
    const cleanupSupplierIds = new Set([
      supplierId,
      ...demoInvoices.map((invoice) => invoice.supplierId),
      ...linkedSuppliers.map((relation) => relation.supplierId),
    ]);

    for (const invoice of demoInvoices) {
      const lines = await tx
        .select()
        .from(qworxSupplierInvoiceItems)
        .where(eq(qworxSupplierInvoiceItems.invoiceId, invoice.id));
      if (invoice.status !== "cancelled") {
        for (const line of lines) {
          if (!line.offerId) continue;
          const [offer] = await tx
            .select()
            .from(qworxSupplierOffers)
            .where(
              and(
                eq(qworxSupplierOffers.id, line.offerId),
                eq(qworxSupplierOffers.supplierId, invoice.supplierId),
              ),
            )
            .for("update");
          if (!offer) continue;
          const [updatedOffer] = await tx
            .update(qworxSupplierOffers)
            .set({
              quantity: sql`${qworxSupplierOffers.quantity} + ${line.quantity}`,
            })
            .where(eq(qworxSupplierOffers.id, offer.id))
            .returning();
          if (offer.productId && updatedOffer) {
            await tx
              .update(qworxSupplierProducts)
              .set({
                quantity: updatedOffer.quantity,
                availability:
                  Number(updatedOffer.quantity) > 0 ? "inStock" : "limited",
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(qworxSupplierProducts.id, offer.productId),
                  eq(qworxSupplierProducts.supplierId, invoice.supplierId),
                ),
              );
          }
        }
      }
    }

    for (const id of invoiceIds) {
      await tx
        .delete(qworxSupplierMoneyMovements)
        .where(
          and(
            inArray(qworxSupplierMoneyMovements.supplierId, [
              ...cleanupSupplierIds,
            ]),
            eq(qworxSupplierMoneyMovements.referenceId, id),
          ),
        );
    }
    const debtIds = debtRows.map((debt) => debt.id);
    if (debtIds.length) {
      await tx
        .delete(qworxSupplierMoneyMovements)
        .where(
          and(
            inArray(qworxSupplierMoneyMovements.supplierId, [
              ...cleanupSupplierIds,
            ]),
            inArray(qworxSupplierMoneyMovements.referenceId, debtIds),
          ),
        );
    }
    if (demoWorkshop) {
      await tx
        .delete(qworxSupplierMoneyMovements)
        .where(
          and(
            inArray(qworxSupplierMoneyMovements.supplierId, [
              ...cleanupSupplierIds,
            ]),
            eq(
              qworxSupplierMoneyMovements.referenceType,
              "workshop_debt_payment",
            ),
            eq(
              qworxSupplierMoneyMovements.reason,
              `دفعة من ورشة ${demoWorkshop.id}`,
            ),
          ),
        );
    }
    if (invoiceIds.length) {
      await tx
        .delete(qworxSupplierInvoices)
        .where(inArray(qworxSupplierInvoices.id, invoiceIds));
    }
    let removedFixtureOffers = 0;
    for (const cleanupId of cleanupSupplierIds) {
      for (const material of demoMaterials) {
        const [offer] = await tx
          .select()
          .from(qworxSupplierOffers)
          .where(
            and(
              eq(qworxSupplierOffers.supplierId, cleanupId),
              eq(qworxSupplierOffers.materialName, material.name),
              eq(qworxSupplierOffers.category, material.category),
              eq(qworxSupplierOffers.unit, material.unit),
              isNull(qworxSupplierOffers.productId),
            ),
          )
          .for("update");
        if (!offer) continue;
        const [orderReference] = demoWorkshop
          ? await tx
              .select({ id: qworxPurchaseOrders.id })
              .from(qworxPurchaseOrders)
              .where(
                and(
                  eq(qworxPurchaseOrders.offerId, offer.id),
                  ne(qworxPurchaseOrders.workshopId, demoWorkshop.id),
                ),
              )
              .limit(1)
          : await tx
              .select({ id: qworxPurchaseOrders.id })
              .from(qworxPurchaseOrders)
              .where(eq(qworxPurchaseOrders.offerId, offer.id))
              .limit(1);
        if (!orderReference) {
          await tx
            .delete(qworxSupplierOffers)
            .where(eq(qworxSupplierOffers.id, offer.id));
          removedFixtureOffers += 1;
        }
      }
    }
    if (demoWorkshop) {
      await tx
        .delete(qworxWorkshops)
        .where(
          and(
            eq(qworxWorkshops.id, demoWorkshop.id),
            eq(qworxWorkshops.ownerId, demoWorkshopOwnerId),
          ),
        );
    }
    await tx
      .delete(qworxProfiles)
      .where(
        and(
          eq(qworxProfiles.id, demoWorkshopOwnerId),
          eq(qworxProfiles.role, "workshopOwner"),
        ),
      );
    return {
      kind: "cleared" as const,
      removedInvoices: invoiceIds.length,
      removedFixtureOffers,
    };
  });
}

function parseSocialLinks(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const input = value as Record<string, unknown>;
  const links: Record<string, string> = {};
  for (const key of socialLinkKeys) {
    const link = input[key];
    if (link === undefined || link === null || link === "") continue;
    if (typeof link !== "string" || link.length > 500) return null;

    try {
      const parsed = new URL(link.trim());
      if (parsed.protocol !== "https:" || parsed.username || parsed.password)
        return null;
      links[key] = parsed.toString();
    } catch {
      return null;
    }
  }
  return links;
}

router.get("/qworx/notifications", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const [profile] = await db
    .select({ role: qworxProfiles.role })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, userId));
  if (!profile) {
    res.json({ notifications: [] });
    return;
  }
  const recipientRole = profile.role;
  if (recipientRole === "workshopOwner")
    await queueDebtDueNotifications(userId);
  const showroomNotificationKinds = [
    "showroom_purchase_order",
    "showroom_sale_order",
    "showroom_purchase_status",
    "new_message",
    "transport_accepted",
    "transport_ready",
    "transport_pickedUp",
    "transport_delivered",
    "transport_cancelled",
  ];
  const notifications = await db
    .select()
    .from(qworxNotifications)
    .where(
      and(
        eq(qworxNotifications.recipientUserId, userId),
        eq(qworxNotifications.recipientRole, recipientRole),
        ...(recipientRole === "showroom"
          ? [inArray(qworxNotifications.kind, showroomNotificationKinds)]
          : []),
      ),
    )
    .orderBy(desc(qworxNotifications.createdAt))
    .limit(30);
  res.json(GetQworxNotificationsResponse.parse({ notifications }));
});

function currentAlgiersDate() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (key: string) =>
    parts.find((part) => part.type === key)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const validTransportDirections = new Set(["east", "west", "north", "south"]);
const validTransportDays = new Set([
  "السبت",
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
]);
const validCollectionMethods = new Set([
  "flexible",
  "cash",
  "cashAtDelivery",
  "debt",
  "none",
]);
const validPayers = new Set(["requester", "receiver", "supplier", "workshop"]);

function transporterCanServe(
  profileDetails: Record<string, unknown> | null | undefined,
  trip: { originWilaya: string; destinationWilaya: string; direction: string },
) {
  if (
    profileDetails?.availability === "busy" ||
    profileDetails?.availability === "unavailable"
  ) {
    return false;
  }
  const covered = Array.isArray(profileDetails?.coverageWilayas)
    ? profileDetails.coverageWilayas.filter(
        (item): item is string => typeof item === "string",
      )
    : [];
  const directions = Array.isArray(profileDetails?.transportDirections)
    ? profileDetails.transportDirections.filter(
        (item): item is string => typeof item === "string",
      )
    : [];
  return (
    (!covered.length ||
      covered.includes(trip.originWilaya) ||
      covered.includes(trip.destinationWilaya)) &&
    (!directions.length || directions.includes(trip.direction))
  );
}

function validDateOnly(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T12:00:00.000Z`))
  );
}

function sewingWeekStartDate() {
  const today = currentAlgiersDate();
  const weekday = new Date(`${today}T12:00:00.000Z`).getUTCDay();
  return addDateOnlyDays(today, -((weekday + 1) % 7));
}

function addDateOnlyDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isValidMoney(value: number, allowZero = false) {
  return (
    Number.isFinite(value) &&
    value <= 9_999_999_999.99 &&
    (allowZero ? value >= 0 : value > 0) &&
    Math.abs(Number(value.toFixed(2)) - value) < 0.000001
  );
}

async function workshopForOwner(ownerId: string) {
  const [profile] = await db
    .select({ role: qworxProfiles.role })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, ownerId));
  if (profile?.role !== "workshopOwner") return undefined;
  const [workshop] = await db
    .select()
    .from(qworxWorkshops)
    .where(eq(qworxWorkshops.ownerId, ownerId));
  if (!workshop || !canManageWorkshop(ownerId, workshop.ownerId))
    return undefined;
  if (workshop.publicCode) return workshop;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const publicCode = `WRK-${randomBytes(5).toString("hex").toUpperCase()}`;
    try {
      const [saved] = await db
        .update(qworxWorkshops)
        .set({ publicCode })
        .where(
          and(
            eq(qworxWorkshops.id, workshop.id),
            isNull(qworxWorkshops.publicCode),
          ),
        )
        .returning();
      if (saved) return saved;
      const [current] = await db
        .select()
        .from(qworxWorkshops)
        .where(eq(qworxWorkshops.id, workshop.id));
      return current;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
  return workshop;
}

async function workforceWorkshopForOwner(ownerId: string) {
  const [profile] = await db
    .select({ role: qworxProfiles.role })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, ownerId));
  if (profile?.role === "workshopOwner") return workshopForOwner(ownerId);
  if (profile?.role === "sewing") return sewingWorkshopForOwner(ownerId);
  return undefined;
}

function isValidTaskUnits(value: unknown): value is number {
  return (
    Number.isSafeInteger(value) && Number(value) >= 1 && Number(value) <= 1000
  );
}

function optionalMoney(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return isValidMoney(parsed, true) ? parsed : null;
}

async function stageForWorkshop(
  workshopId: string,
  stageKey: string,
  legacyFallback = true,
) {
  const [settings] = await db
    .select()
    .from(qworxWorkshopSettings)
    .where(eq(qworxWorkshopSettings.workshopId, workshopId));
  const stages = getWorkshopStages(settings, legacyFallback);
  const stage = stages.find((item) => item.key === stageKey && item.active);
  return { settings, stage };
}

async function stageForWorkOwner(
  ownerId: string,
  workshopId: string,
  stageKey: string,
) {
  const [profile] = await db
    .select({ role: qworxProfiles.role })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, ownerId));
  return stageForWorkshop(
    workshopId,
    stageKey,
    profile?.role === "workshopOwner",
  );
}

async function resolveWorkshopTaskPrices(input: {
  workshopId: string;
  stageKey: string;
  modelId?: string | null;
  manualPriceDzd?: number;
  units: number;
  allowLegacyZeroDefault?: boolean;
}) {
  const [stagePrice] = await db
    .select()
    .from(qworxWorkshopStagePrices)
    .where(
      and(
        eq(qworxWorkshopStagePrices.workshopId, input.workshopId),
        eq(qworxWorkshopStagePrices.stageKey, input.stageKey),
      ),
    );
  const [modelPrice] = input.modelId
    ? await db
        .select()
        .from(qworxWorkshopModelStagePrices)
        .where(
          and(
            eq(qworxWorkshopModelStagePrices.modelId, input.modelId),
            eq(qworxWorkshopModelStagePrices.stageKey, input.stageKey),
          ),
        )
    : [];
  const [sewingModelPrice] = input.modelId
    ? await db
        .select()
        .from(qworxSewingModelStagePrices)
        .where(
          and(
            eq(qworxSewingModelStagePrices.modelId, input.modelId),
            eq(qworxSewingModelStagePrices.stageKey, input.stageKey),
          ),
        )
    : [];
  return resolveTaskPrice({
    stagePrice: stagePrice
      ? { basis: stagePrice.basis, priceDzd: stagePrice.priceDzd }
      : input.allowLegacyZeroDefault
        ? { basis: "unit", priceDzd: 0 }
        : null,
    modelPrice: sewingModelPrice
      ? { basis: sewingModelPrice.basis, priceDzd: sewingModelPrice.priceDzd }
      : modelPrice
        ? { basis: modelPrice.basis, priceDzd: modelPrice.priceDzd }
        : null,
    manualPriceDzd: input.manualPriceDzd,
    units: input.units,
  });
}

async function linkedWorkshopOrderId(workshopId: string, value: unknown) {
  const orderId = text(value, 50);
  if (!orderId) return { valid: true as const, orderId: null };
  if (!isUuid(orderId)) return { valid: false as const, orderId: null };
  const [order] = await db
    .select({ id: qworxWorkshopOrders.id })
    .from(qworxWorkshopOrders)
    .where(
      and(
        eq(qworxWorkshopOrders.id, orderId),
        eq(qworxWorkshopOrders.workshopId, workshopId),
      ),
    );
  if (order) return { valid: true as const, orderId: order.id };
  const [sewingOrder] = await db
    .select({ id: qworxSewingOrders.id })
    .from(qworxSewingOrders)
    .where(
      and(
        eq(qworxSewingOrders.id, orderId),
        eq(qworxSewingOrders.workshopId, workshopId),
      ),
    );
  return sewingOrder
    ? { valid: true as const, orderId: sewingOrder.id }
    : { valid: false as const, orderId: null };
}

async function linkedWorkshopModelId(
  workshopId: string,
  value: unknown,
): Promise<{
  valid: boolean;
  modelId: string | null;
  kind: "workshop" | "sewing" | null;
}> {
  const modelId = text(value, 50);
  if (!modelId) return { valid: true, modelId: null, kind: null };
  if (!isUuid(modelId)) return { valid: false, modelId: null, kind: null };
  const [model] = await db
    .select({ id: qworxWorkshopModels.id })
    .from(qworxWorkshopModels)
    .where(
      and(
        eq(qworxWorkshopModels.id, modelId),
        eq(qworxWorkshopModels.workshopId, workshopId),
      ),
    );
  if (model) return { valid: true, modelId: model.id, kind: "workshop" };
  const [sewingModel] = await db
    .select({ id: qworxSewingModels.id })
    .from(qworxSewingModels)
    .where(
      and(
        eq(qworxSewingModels.id, modelId),
        eq(qworxSewingModels.workshopId, workshopId),
      ),
    );
  return sewingModel
    ? { valid: true, modelId: sewingModel.id, kind: "sewing" }
    : { valid: false, modelId: null, kind: null };
}

async function insertTaskBatch(input: {
  workshopId: string;
  title: string;
  stage: string;
  workerId: string | null;
  status: "available" | "inProgress" | "completed";
  workMode: string;
  pricingBasis: string;
  prices: number[];
  workshopOrderId: string | null;
  workshopModelId: string | null;
}) {
  const batchId = randomUUID();
  const completedAt = input.status === "completed" ? new Date() : null;
  return db
    .insert(qworxTasks)
    .values(
      input.prices.map((payDzd, index) => ({
        workshopId: input.workshopId,
        batchId,
        title: input.title,
        stage: input.stage,
        workerId: input.workerId,
        status: input.status,
        payDzd,
        workMode: input.workMode,
        pricingBasis: input.pricingBasis,
        unitNumber: index + 1,
        unitCount: input.prices.length,
        workshopOrderId: input.workshopOrderId,
        workshopModelId: input.workshopModelId,
        bookedFor: input.status === "inProgress" ? currentAlgiersDate() : null,
        completedAt,
      })),
    )
    .returning();
}

async function sewingWorkshopForOwner(ownerId: string) {
  const [profile] = await db
    .select({ role: qworxProfiles.role, name: qworxProfiles.name })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, ownerId));
  if (profile?.role !== "sewing") return undefined;
  let [workshop] = await db
    .select()
    .from(qworxWorkshops)
    .where(eq(qworxWorkshops.ownerId, ownerId));
  if (!workshop) {
    const [created] = await db
      .insert(qworxWorkshops)
      .values({
        ownerId,
        name: profile.name,
        publicCode: `WRK-${randomBytes(5).toString("hex").toUpperCase()}`,
      })
      .onConflictDoNothing()
      .returning();
    workshop =
      created ??
      (
        await db
          .select()
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.ownerId, ownerId))
      )[0];
  }
  if (!workshop || workshop.publicCode) return workshop;
  const publicCode = `WRK-${randomBytes(5).toString("hex").toUpperCase()}`;
  const [saved] = await db
    .update(qworxWorkshops)
    .set({ publicCode })
    .where(
      and(
        eq(qworxWorkshops.id, workshop.id),
        isNull(qworxWorkshops.publicCode),
      ),
    )
    .returning();
  return (
    saved ??
    (
      await db
        .select()
        .from(qworxWorkshops)
        .where(eq(qworxWorkshops.id, workshop.id))
    )[0]
  );
}

function normalizeWorkshopCode(value: unknown) {
  const input = text(value, 500);
  if (!input) return "";
  try {
    if (/^https?:\/\//i.test(input)) {
      const url = new URL(input);
      const workshopValue = [...url.searchParams.entries()].find(
        ([key]) =>
          key.toLowerCase() === "workshop" ||
          key.toLowerCase() === "workshopid",
      )?.[1];
      return (workshopValue ?? "").trim().toUpperCase();
    }
  } catch {
    return "";
  }
  return input.replace(/\s+/g, "").toUpperCase();
}

async function queueDebtDueNotifications(userId: string) {
  const now = Date.now();
  if (now - (debtReminderChecks.get(userId) ?? 0) < 30_000) return;
  debtReminderChecks.set(userId, now);

  const workshop = await workshopForOwner(userId);
  if (!workshop) return;
  const today = currentAlgiersDate();
  const reminderThrough = addDateOnlyDays(today, 3);
  const dueDebts = await db
    .select()
    .from(qworxWorkshopDebts)
    .where(
      and(
        eq(qworxWorkshopDebts.workshopId, workshop.id),
        lte(qworxWorkshopDebts.dueDate, reminderThrough),
        or(
          isNull(qworxWorkshopDebts.lastReminderDate),
          ne(qworxWorkshopDebts.lastReminderDate, today),
        ),
        sql`${qworxWorkshopDebts.amount} > ${qworxWorkshopDebts.paidAmount}`,
      ),
    )
    .orderBy(asc(qworxWorkshopDebts.dueDate))
    .limit(100);

  for (const debt of dueDebts) {
    if (debt.lastReminderDate === today) continue;
    await db.transaction(async (tx) => {
      const [claimedDebt] = await tx
        .update(qworxWorkshopDebts)
        .set({ lastReminderDate: today })
        .where(
          and(
            eq(qworxWorkshopDebts.id, debt.id),
            or(
              isNull(qworxWorkshopDebts.lastReminderDate),
              ne(qworxWorkshopDebts.lastReminderDate, today),
            ),
            sql`${qworxWorkshopDebts.amount} > ${qworxWorkshopDebts.paidAmount}`,
          ),
        )
        .returning();
      if (!claimedDebt) return;

      const remaining =
        Number(claimedDebt.amount) - Number(claimedDebt.paidAmount);
      const dueText =
        claimedDebt.dueDate < today
          ? `كان موعد خلاص ${claimedDebt.counterpartyName} في ${claimedDebt.dueDate}`
          : claimedDebt.dueDate === today
            ? `موعد خلاص ${claimedDebt.counterpartyName} اليوم`
            : `اقترب موعد خلاص ${claimedDebt.counterpartyName} في ${claimedDebt.dueDate}`;
      await tx.insert(qworxNotifications).values({
        recipientUserId: userId,
        recipientRole: "workshopOwner",
        actorName: workshop.name,
        kind: "debt_due",
        title: "تذكير بموعد خلاص",
        body: `${dueText} · المتبقي ${remaining.toFixed(2)} دج`,
        href: "/management/finance",
      });
    });
  }
}

async function workshopFinanceState(workshopId: string) {
  const [debts, sales, movements, totals, debtTotals] = await Promise.all([
    db
      .select()
      .from(qworxWorkshopDebts)
      .where(eq(qworxWorkshopDebts.workshopId, workshopId))
      .orderBy(asc(qworxWorkshopDebts.dueDate))
      .limit(100),
    db
      .select()
      .from(qworxWorkshopSales)
      .where(eq(qworxWorkshopSales.workshopId, workshopId))
      .orderBy(
        desc(qworxWorkshopSales.saleDate),
        desc(qworxWorkshopSales.createdAt),
      )
      .limit(100),
    db
      .select()
      .from(qworxWorkshopMoneyMovements)
      .where(eq(qworxWorkshopMoneyMovements.workshopId, workshopId))
      .orderBy(
        desc(qworxWorkshopMoneyMovements.movementDate),
        desc(qworxWorkshopMoneyMovements.createdAt),
      )
      .limit(100),
    db
      .select({
        income: sql<string>`coalesce(sum(case when ${qworxWorkshopMoneyMovements.kind} = 'income' then ${qworxWorkshopMoneyMovements.amount} else 0 end), 0)::text`,
        expenses: sql<string>`coalesce(sum(case when ${qworxWorkshopMoneyMovements.kind} = 'expense' then ${qworxWorkshopMoneyMovements.amount} else 0 end), 0)::text`,
      })
      .from(qworxWorkshopMoneyMovements)
      .where(eq(qworxWorkshopMoneyMovements.workshopId, workshopId)),
    db
      .select({
        payable: sql<string>`coalesce(sum(case when ${qworxWorkshopDebts.direction} = 'payable' then ${qworxWorkshopDebts.amount} - ${qworxWorkshopDebts.paidAmount} else 0 end), 0)::text`,
        receivable: sql<string>`coalesce(sum(case when ${qworxWorkshopDebts.direction} = 'receivable' then ${qworxWorkshopDebts.amount} - ${qworxWorkshopDebts.paidAmount} else 0 end), 0)::text`,
      })
      .from(qworxWorkshopDebts)
      .where(
        and(
          eq(qworxWorkshopDebts.workshopId, workshopId),
          sql`${qworxWorkshopDebts.amount} > ${qworxWorkshopDebts.paidAmount}`,
        ),
      ),
  ]);
  const totalIncome = Number(totals[0]?.income ?? 0);
  const totalExpenses = Number(totals[0]?.expenses ?? 0);
  return {
    workshopDebts: debts,
    workshopSales: sales,
    moneyMovements: movements,
    financeSummary: {
      totalIncome: totalIncome.toFixed(2),
      totalExpenses: totalExpenses.toFixed(2),
      balance: (totalIncome - totalExpenses).toFixed(2),
      outstandingPayable: Number(debtTotals[0]?.payable ?? 0).toFixed(2),
      outstandingReceivable: Number(debtTotals[0]?.receivable ?? 0).toFixed(2),
    },
  };
}

async function workshopCalculatorState(workshopId: string) {
  const [workshopModels, materialCosts, inventory, salons] = await Promise.all([
    db
      .select()
      .from(qworxWorkshopModels)
      .where(eq(qworxWorkshopModels.workshopId, workshopId))
      .orderBy(asc(qworxWorkshopModels.name)),
    db
      .select()
      .from(qworxWorkshopMaterialCosts)
      .where(eq(qworxWorkshopMaterialCosts.workshopId, workshopId)),
    db
      .select()
      .from(qworxInventoryItems)
      .where(eq(qworxInventoryItems.workshopId, workshopId))
      .orderBy(asc(qworxInventoryItems.name)),
    db
      .select()
      .from(qworxWorkshopSalons)
      .where(eq(qworxWorkshopSalons.workshopId, workshopId))
      .orderBy(asc(qworxWorkshopSalons.name)),
  ]);
  const salonNames = new Map(salons.map((salon) => [salon.id, salon.name]));
  const materialItems = workshopModels.length
    ? await db
        .select()
        .from(qworxWorkshopModelItems)
        .where(
          inArray(
            qworxWorkshopModelItems.modelId,
            workshopModels.map((model) => model.id),
          ),
        )
    : [];
  const itemsByModel = new Map<string, typeof materialItems>();
  for (const item of materialItems) {
    itemsByModel.set(item.modelId, [
      ...(itemsByModel.get(item.modelId) ?? []),
      item,
    ]);
  }
  return {
    workshopModels: workshopModels.map((model) => ({
      ...model,
      salonName: model.salonId ? salonNames.get(model.salonId) ?? model.name : null,
      materialItems: itemsByModel.get(model.id) ?? [],
    })),
    workshopSalons: salons,
    materialCosts,
    inventory,
  };
}

async function deleteStoredObjectIfPresent(
  objectPath: string | null | undefined,
) {
  if (!objectPath?.startsWith("/objects/")) return;
  try {
    await objectStorage.deleteObjectEntity(objectPath);
  } catch (error) {
    if (!(error instanceof ObjectNotFoundError)) throw error;
  }
}

async function postsForWorker(workerId: string, viewerId: string) {
  const posts = await db
    .select({
      id: qworxPosts.id,
      workerId: qworxPosts.workerId,
      authorName: qworxPosts.authorName,
      authorRole: qworxPosts.authorRole,
      authorSpecialties: qworxPosts.authorSpecialties,
      authorAvatarUrl: qworxPosts.authorAvatarUrl,
      authorPhone: qworxPosts.authorPhone,
      authorCity: qworxPosts.authorCity,
      caption: qworxPosts.caption,
      mediaUrl: qworxPosts.mediaUrl,
      mediaType: qworxPosts.mediaType,
      shareCount: qworxPosts.shareCount,
      isSponsored: qworxPosts.isSponsored,
      createdAt: qworxPosts.createdAt,
      likeCount: sql<number>`(select count(*)::int from qworx_post_likes where post_id = ${qworxPosts.id})`,
      likedByMe: sql<boolean>`exists (select 1 from qworx_post_likes where post_id = ${qworxPosts.id} and user_id = ${viewerId})`,
    })
    .from(qworxPosts)
    .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxPosts.workerId))
    .where(
      and(
        eq(qworxPosts.workerId, workerId),
        eq(qworxPosts.authorRole, "worker"),
      ),
    )
    .orderBy(desc(qworxPosts.createdAt));
  const ids = posts.map((post) => post.id);
  const comments = await commentsForPosts(ids, viewerId);
  return posts.map((post) => ({
    ...post,
    comments: comments.filter((comment) => comment.postId === post.id),
  }));
}

async function commentsForPosts(postIds: string[], viewerId: string) {
  if (!postIds.length) return [];
  return db
    .select({
      id: qworxPostComments.id,
      postId: qworxPostComments.postId,
      userId: qworxPostComments.userId,
      authorName: qworxPostComments.authorName,
      authorAvatarUrl: qworxPostComments.authorAvatarUrl,
      body: qworxPostComments.body,
      mediaUrl: qworxPostComments.mediaUrl,
      mediaType: qworxPostComments.mediaType,
      parentCommentId: qworxPostComments.parentCommentId,
      createdAt: qworxPostComments.createdAt,
      likeCount: sql<number>`(select count(*)::int from qworx_post_comment_likes where comment_id = ${qworxPostComments.id})`,
      likedByMe: sql<boolean>`exists (select 1 from qworx_post_comment_likes where comment_id = ${qworxPostComments.id} and user_id = ${viewerId})`,
    })
    .from(qworxPostComments)
    .where(inArray(qworxPostComments.postId, postIds))
    .orderBy(desc(qworxPostComments.createdAt));
}

async function sharedPosts(
  viewerId: string,
  filters: { profileId?: string; authorRole?: string; postId?: string } = {},
) {
  const query = db
    .select({
      id: qworxPosts.id,
      workerId: qworxPosts.workerId,
      caption: qworxPosts.caption,
      mediaUrl: qworxPosts.mediaUrl,
      mediaType: qworxPosts.mediaType,
      shareCount: qworxPosts.shareCount,
      isSponsored: qworxPosts.isSponsored,
      createdAt: qworxPosts.createdAt,
      authorName: qworxPosts.authorName,
      authorRole: qworxPosts.authorRole,
      authorSpecialties: qworxPosts.authorSpecialties,
      authorCity: qworxPosts.authorCity,
      authorPhone: qworxPosts.authorPhone,
      authorAvatarUrl: qworxPosts.authorAvatarUrl,
      likeCount: sql<number>`(select count(*)::int from qworx_post_likes where post_id = ${qworxPosts.id})`,
      likedByMe: sql<boolean>`exists (select 1 from qworx_post_likes where post_id = ${qworxPosts.id} and user_id = ${viewerId})`,
    })
    .from(qworxPosts)
    .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxPosts.workerId))
    .where(
      and(
        filters.profileId
          ? eq(qworxPosts.workerId, filters.profileId)
          : undefined,
        filters.authorRole
          ? eq(qworxPosts.authorRole, filters.authorRole)
          : undefined,
        filters.postId ? eq(qworxPosts.id, filters.postId) : undefined,
      ),
    );
  if (filters.profileId || filters.postId) {
    return query.orderBy(desc(qworxPosts.createdAt)).limit(100);
  }
  return query
    .orderBy(
      sql<number>`CASE WHEN EXISTS (
      SELECT 1 FROM qworx_follows
      WHERE follower_id = ${viewerId} AND followed_profile_id = ${qworxPosts.workerId}
    ) THEN 0 ELSE 1 END`,
      desc(qworxPosts.createdAt),
    )
    .limit(100);
}

router.get("/qworx/public-gallery", async (_req, res): Promise<void> => {
  const profiles = await db
    .select({
      id: qworxProfiles.id,
      role: qworxProfiles.role,
      name: qworxProfiles.name,
      city: qworxProfiles.city,
      avatarUrl: qworxProfiles.avatarUrl,
      specialties: qworxProfiles.specialties,
      profileDetails: qworxProfiles.profileDetails,
    })
    .from(qworxProfiles)
    .where(inArray(qworxProfiles.role, ["workshopOwner", "sewing", "showroom"]))
    .orderBy(desc(qworxProfiles.updatedAt))
    .limit(500);
  const items = profiles
    .flatMap((profile) => {
      const publicWorks = profile.profileDetails?.["publicWorks"];
      if (!Array.isArray(publicWorks)) return [];
      return publicWorks
        .filter(
          (work): work is Record<string, unknown> =>
            Boolean(work) && typeof work === "object" && !Array.isArray(work),
        )
        .filter(
          (work) =>
            typeof work["id"] === "string" &&
            typeof work["title"] === "string" &&
            typeof work["category"] === "string" &&
            typeof work["mediaUrl"] === "string" &&
            work["mediaUrl"].startsWith("/objects/"),
        )
        .map((work) => ({
          id: `${profile.id}:${String(work["id"])}`,
          authorId: profile.id,
          authorName: profile.name,
          authorRole: profile.role,
          authorSpecialties: profile.specialties,
          authorCity: profile.city,
          authorAvatarUrl: profile.avatarUrl,
          caption: `${String(work["title"])} · ${String(work["category"])}`,
          mediaUrl: String(work["mediaUrl"]),
          mediaType: "photo",
          createdAt:
            typeof work["createdAt"] === "string"
              ? work["createdAt"]
              : new Date(0).toISOString(),
        }));
    })
    .sort(
      (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
    )
    .slice(0, 100);
  res.json(GetPublicWorkshopGalleryResponse.parse({ items }));
});

router.get(
  "/qworx/workshop-orders/tracking/:token",
  trackingRateLimit,
  async (req, res): Promise<void> => {
    const parsed = GetWorkshopOrderTrackingParams.safeParse(req.params);
    if (!parsed.success || !/^[A-Za-z0-9_-]{43}$/.test(parsed.data.token)) {
      res.status(404).json({ error: "Tracking link not found" });
      return;
    }
    res.set("Cache-Control", "private, no-store");
    const [order] = await db
      .select({
        title: qworxWorkshopOrders.title,
        modelName: qworxWorkshopOrders.modelName,
        shape: qworxWorkshopOrders.shape,
        dimensions: qworxWorkshopOrders.dimensions,
        quantity: qworxWorkshopOrders.quantity,
        productUnit: qworxWorkshopOrders.productUnit,
        totalAmount: qworxWorkshopOrders.totalAmount,
        depositAmount: qworxWorkshopOrders.depositAmount,
        status: qworxWorkshopOrders.status,
        id: qworxWorkshopOrders.id,
      })
      .from(qworxWorkshopOrders)
      .where(eq(qworxWorkshopOrders.trackingToken, parsed.data.token))
      .limit(1);
    if (!order) {
      res.status(404).json({ error: "Tracking link not found" });
      return;
    }
    const events = await db
      .select({
        status: qworxWorkshopOrderEvents.status,
        createdAt: qworxWorkshopOrderEvents.createdAt,
      })
      .from(qworxWorkshopOrderEvents)
      .where(eq(qworxWorkshopOrderEvents.orderId, order.id))
      .orderBy(asc(qworxWorkshopOrderEvents.createdAt));
    const totalAmount = Number(order.totalAmount);
    const depositAmount = Number(order.depositAmount);
    res.json(
      GetWorkshopOrderTrackingResponse.parse({
        modelName: order.modelName || order.title,
        shape: order.shape,
        dimensions: order.dimensions,
        quantity: order.quantity,
        productUnit: order.productUnit,
        totalAmount: order.totalAmount,
        depositAmount: order.depositAmount,
        remainingAmount: Math.max(0, totalAmount - depositAmount).toFixed(2),
        status: order.status,
        events,
      }),
    );
  },
);

router.get("/qworx/state", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }

  if (req.query.includeFinance === "true") {
    const [owner] = await db
      .select({ role: qworxProfiles.role })
      .from(qworxProfiles)
      .where(eq(qworxProfiles.id, userId));
    if (owner?.role !== "workshopOwner") {
      res.status(403).json({ error: "Workshop owner access required" });
      return;
    }
    const [financeWorkshop] = await db
      .select({
        id: qworxWorkshops.id,
        name: qworxWorkshops.name,
        publicCode: qworxWorkshops.publicCode,
      })
      .from(qworxWorkshops)
      .where(eq(qworxWorkshops.ownerId, userId));
    const financeData = financeWorkshop
      ? await workshopFinanceState(financeWorkshop.id)
      : {
          workshopDebts: [],
          workshopSales: [],
          moneyMovements: [],
          financeSummary: {
            totalIncome: "0.00",
            totalExpenses: "0.00",
            balance: "0.00",
            outstandingPayable: "0.00",
            outstandingReceivable: "0.00",
          },
        };
    res.json({ workshop: financeWorkshop ?? null, ...financeData });
    return;
  }

  if (req.query.includeWorkshopCalculator === "true") {
    const workshop = await workshopForOwner(userId);
    if (!workshop) {
      res.status(403).json({ error: "Workshop owner access required" });
      return;
    }
    const calculatorData = await workshopCalculatorState(workshop.id);
    res.json({
      workshop: { id: workshop.id, name: workshop.name },
      ...calculatorData,
    });
    return;
  }

  const requestedProfile = text(req.query.profileId);
  if (requestedProfile) {
    let [profile] = await db
      .select()
      .from(qworxProfiles)
      .where(eq(qworxProfiles.id, requestedProfile));
    if (!profile) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    const authorRole = text(req.query.authorRole, 50) || profile.role;
    const rawPosts = await sharedPosts(userId, {
      profileId: requestedProfile,
      authorRole,
    });
    const originalAuthor = rawPosts[0];
    if (profile.role !== authorRole && originalAuthor) {
      profile = {
        ...profile,
        role: originalAuthor.authorRole,
        name: originalAuthor.authorName,
        avatarUrl: originalAuthor.authorAvatarUrl,
        specialties: originalAuthor.authorSpecialties,
        city: originalAuthor.authorCity,
        phone: originalAuthor.authorPhone,
      };
    } else if (profile.role !== authorRole) {
      res.status(404).json({ error: "Profile not found for this profession" });
      return;
    }
    const publicProfile =
      requestedProfile === userId
        ? profile
        : {
            ...profile,
            profileDetails: Object.fromEntries(
              Object.entries(profile.profileDetails ?? {}).filter(([key]) =>
                [
                  "availability",
                  "experienceYears",
                  "vehicleType",
                  "loadCapacity",
                  "regularRoutes",
                  "coverageWilayas",
                  "transportDirections",
                  "transportServices",
                  "transportDays",
                  "showroomCategories",
                  "publicWorks",
                ].includes(key),
              ),
            ),
          };
    const postIds = rawPosts.map((post) => post.id);
    const comments = await commentsForPosts(postIds, userId);
    const posts = rawPosts.map((post) => ({
      ...post,
      comments: comments.filter((comment) => comment.postId === post.id),
    }));
    const reviews = ["worker", "showroom"].includes(profile.role)
      ? await db
          .select({
            id: qworxReviews.id,
            rating: qworxReviews.rating,
            comment: qworxReviews.comment,
            createdAt: qworxReviews.createdAt,
          })
          .from(qworxReviews)
          .where(eq(qworxReviews.workerId, requestedProfile))
          .orderBy(desc(qworxReviews.createdAt))
      : [];
    const supplierProducts =
      profile.role === "supplier"
        ? await db
            .select()
            .from(qworxSupplierProducts)
            .where(eq(qworxSupplierProducts.supplierId, requestedProfile))
            .orderBy(desc(qworxSupplierProducts.createdAt))
        : [];
    const supplierOffers =
      profile.role === "supplier"
        ? await db
            .select()
            .from(qworxSupplierOffers)
            .where(eq(qworxSupplierOffers.supplierId, requestedProfile))
            .orderBy(desc(qworxSupplierOffers.createdAt))
        : [];
    const showroomInventory =
      profile.role === "showroom"
        ? await db
            .select({
              id: qworxShowroomInventory.id,
              showroomId: qworxShowroomInventory.showroomId,
              name: qworxShowroomInventory.name,
              model: qworxShowroomInventory.model,
              suitableFabric: qworxShowroomInventory.suitableFabric,
              availableColors: qworxShowroomInventory.availableColors,
              quantity: qworxShowroomInventory.quantity,
              unit: qworxShowroomInventory.unit,
              salePrice: qworxShowroomInventory.salePrice,
              mediaUrl: qworxShowroomInventory.mediaUrl,
            })
            .from(qworxShowroomInventory)
            .where(eq(qworxShowroomInventory.showroomId, requestedProfile))
            .orderBy(desc(qworxShowroomInventory.updatedAt))
        : [];
    const memberships =
      profile.role === "worker"
        ? await db
            .select({
              workshopId: qworxMemberships.workshopId,
              joinedAt: qworxMemberships.joinedAt,
            })
            .from(qworxMemberships)
            .where(eq(qworxMemberships.workerId, requestedProfile))
        : [];
    const workshopIds = memberships.map((item) => item.workshopId);
    const workshops = workshopIds.length
      ? await db
          .select({
            id: qworxWorkshops.id,
            name: qworxWorkshops.name,
            city: qworxProfiles.city,
          })
          .from(qworxWorkshops)
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(inArray(qworxWorkshops.id, workshopIds))
      : [];
    let sewingModels: Array<
      typeof qworxSewingModels.$inferSelect & { workshopName?: string }
    > = [];
    let sewingPartners: Array<{
      workshopId: string;
      name: string;
      publicCode: null;
      city: string;
      linkedAt: Date;
    }> = [];
    let linkedWorkshops: Array<{
      id: string;
      name: string;
      publicCode: null;
      city: string;
      linkedAt: Date;
    }> = [];
    let linkedSuppliers: Array<{
      id: string;
      name: string;
      city: string;
      avatarUrl: string;
      linkedAt: Date;
    }> = [];
    if (profile.role === "sewing") {
      const targetSewingWorkshop =
        await sewingWorkshopForOwner(requestedProfile);
      if (targetSewingWorkshop) {
        sewingModels = await db
          .select({
            ...getTableColumns(qworxSewingModels),
            workshopName: qworxWorkshops.name,
          })
          .from(qworxSewingModels)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxSewingModels.workshopId),
          )
          .where(eq(qworxSewingModels.workshopId, targetSewingWorkshop.id))
          .orderBy(asc(qworxSewingModels.name));
        sewingPartners = await db
          .select({
            workshopId: qworxWorkshopPartners.partnerWorkshopId,
            name: qworxWorkshops.name,
            publicCode: sql<null>`null`,
            city: qworxProfiles.city,
            linkedAt: qworxWorkshopPartners.linkedAt,
          })
          .from(qworxWorkshopPartners)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopPartners.partnerWorkshopId),
          )
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(
            eq(qworxWorkshopPartners.sewingWorkshopId, targetSewingWorkshop.id),
          )
          .orderBy(desc(qworxWorkshopPartners.linkedAt));
      }
    }
    if (profile.role === "supplier") {
      linkedWorkshops = await db
        .select({
          id: qworxWorkshops.id,
          name: qworxWorkshops.name,
          publicCode: sql<null>`null`,
          city: qworxProfiles.city,
          linkedAt: qworxWorkshopSuppliers.linkedAt,
        })
        .from(qworxWorkshopSuppliers)
        .innerJoin(
          qworxWorkshops,
          eq(qworxWorkshops.id, qworxWorkshopSuppliers.workshopId),
        )
        .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxWorkshops.ownerId))
        .where(eq(qworxWorkshopSuppliers.supplierId, requestedProfile))
        .orderBy(desc(qworxWorkshopSuppliers.linkedAt));
    }
    if (profile.role === "workshopOwner") {
      const targetWorkshop = await workshopForOwner(requestedProfile);
      linkedSuppliers = targetWorkshop
        ? await db
            .select({
              id: qworxProfiles.id,
              name: sql<string>`coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})`,
              city: qworxProfiles.city,
              avatarUrl: qworxProfiles.avatarUrl,
              linkedAt: qworxWorkshopSuppliers.linkedAt,
            })
            .from(qworxWorkshopSuppliers)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxWorkshopSuppliers.supplierId),
            )
            .where(eq(qworxWorkshopSuppliers.workshopId, targetWorkshop.id))
            .orderBy(desc(qworxWorkshopSuppliers.linkedAt))
        : [];
    }
    res.json(
      GetQworxStateResponse.parse({
        profile: publicProfile,
        posts,
        reviews,
        relations: workshops.map((workshop) => ({
          workshop,
          membership: {
            joinedAt:
              memberships
                .find((membership) => membership.workshopId === workshop.id)
                ?.joinedAt.toISOString() ?? "",
          },
        })),
        linkedWorkshops,
        linkedSuppliers,
        supplierProducts,
        supplierOffers,
        showroomInventory,
        sewingModels,
        sewingPartners,
      }),
    );
    return;
  }

  const [profile] = await db
    .select()
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, userId));
  if (!profile) {
    res.json({
      profile: null,
      posts: [],
      relations: [],
      linkedWorkshops: [],
      linkedSuppliers: [],
      workshopOrders: [],
      tasks: [],
      availableTasks: [],
      transportTrips: [],
      sewingOrders: [],
      showroomOrders: [],
    });
    return;
  }
  const requestedPostId = text(req.query.postId, 36);
  if (
    requestedPostId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      requestedPostId,
    )
  ) {
    res.status(400).json({ error: "Valid post ID required" });
    return;
  }
  const rawFeedPosts = await sharedPosts(
    userId,
    requestedPostId ? { postId: requestedPostId } : {},
  );
  const postIds = rawFeedPosts.map((post) => post.id);
  const comments = await commentsForPosts(postIds, userId);
  const feedPosts = rawFeedPosts.map((post) => ({
    ...post,
    comments: comments.filter((comment) => comment.postId === post.id),
  }));
  const workshop =
    profile?.role === "sewing"
      ? await sewingWorkshopForOwner(userId)
      : await workshopForOwner(userId);
  const workerDirectory =
    profile?.role === "workshopOwner"
      ? await db
          .select({ id: qworxProfiles.id, name: qworxProfiles.name })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.role, "worker"))
          .orderBy(desc(qworxProfiles.updatedAt))
          .limit(100)
      : [];
  const memberships =
    profile?.role === "worker"
      ? await db
          .select()
          .from(qworxMemberships)
          .where(eq(qworxMemberships.workerId, userId))
      : [];
  const memberWorkshopIds = memberships.map((item) => item.workshopId);
  const workforceWorkshopIds =
    (profile?.role === "workshopOwner" || profile?.role === "sewing") &&
    workshop
      ? [workshop.id]
      : profile?.role === "worker"
        ? memberWorkshopIds
        : [];
  const workshopSettings = workforceWorkshopIds.length
    ? await db
        .select()
        .from(qworxWorkshopSettings)
        .where(inArray(qworxWorkshopSettings.workshopId, workforceWorkshopIds))
    : [];
  const workshopStagePrices = workforceWorkshopIds.length
    ? await db
        .select()
        .from(qworxWorkshopStagePrices)
        .where(
          inArray(qworxWorkshopStagePrices.workshopId, workforceWorkshopIds),
        )
    : [];
  const workshopModelStagePrices =
    (profile?.role === "workshopOwner" || profile?.role === "sewing") &&
    workshop
      ? [
          ...(
            await db
              .select({ price: qworxWorkshopModelStagePrices })
              .from(qworxWorkshopModelStagePrices)
              .innerJoin(
                qworxWorkshopModels,
                eq(
                  qworxWorkshopModelStagePrices.modelId,
                  qworxWorkshopModels.id,
                ),
              )
              .where(eq(qworxWorkshopModels.workshopId, workshop.id))
          ).map((row) => row.price),
          ...(
            await db
              .select({ price: qworxSewingModelStagePrices })
              .from(qworxSewingModelStagePrices)
              .innerJoin(
                qworxSewingModels,
                eq(qworxSewingModelStagePrices.modelId, qworxSewingModels.id),
              )
              .where(eq(qworxSewingModels.workshopId, workshop.id))
          ).map((row) => row.price),
        ]
      : [];
  const ownTasks =
    (profile?.role === "workshopOwner" || profile?.role === "sewing") &&
    workshop
      ? await db
          .select()
          .from(qworxTasks)
          .where(eq(qworxTasks.workshopId, workshop.id))
          .orderBy(desc(qworxTasks.createdAt))
      : [];
  let availableTasks =
    profile?.role === "worker" && memberWorkshopIds.length
      ? await db
          .select()
          .from(qworxTasks)
          .where(
            and(
              inArray(qworxTasks.workshopId, memberWorkshopIds),
              inArray(qworxTasks.status, ["available", "waiting"]),
              eq(qworxTasks.workMode, "market"),
              isNull(qworxTasks.workerId),
              isNull(qworxTasks.bookedFor),
            ),
          )
          .orderBy(desc(qworxTasks.createdAt))
      : [];
  let workerTasks =
    profile?.role === "worker"
      ? await db
          .select()
          .from(qworxTasks)
          .where(eq(qworxTasks.workerId, userId))
          .orderBy(desc(qworxTasks.createdAt))
      : [];
  if (profile?.role === "worker") {
    const membershipByWorkshop = new Map(
      memberships.map((membership) => [membership.workshopId, membership]),
    );
    availableTasks = availableTasks.filter((task) =>
      workerCanSeeStage(membershipByWorkshop.get(task.workshopId), task.stage),
    );
    const taskOrderIds = [
      ...new Set(
        [...availableTasks, ...workerTasks].flatMap((task) =>
          task.workshopOrderId ? [task.workshopOrderId] : [],
        ),
      ),
    ];
    const taskOrders = taskOrderIds.length
      ? await db
          .select({
            id: qworxWorkshopOrders.id,
            workshopId: qworxWorkshopOrders.workshopId,
            modelName: qworxWorkshopOrders.modelName,
            shape: qworxWorkshopOrders.shape,
            dimensions: qworxWorkshopOrders.dimensions,
            priority: qworxWorkshopOrders.priority,
            stageKeys: qworxWorkshopOrders.stageKeys,
          })
          .from(qworxWorkshopOrders)
          .where(inArray(qworxWorkshopOrders.id, taskOrderIds))
      : [];
    const taskOrderById = new Map(taskOrders.map((order) => [order.id, order]));
    const stageSettingsByWorkshop = new Map(
      workshopSettings.map((setting) => [setting.workshopId, setting]),
    );
    const addSafeStageOrderSummary = (task: (typeof workerTasks)[number]) => {
      const order = task.workshopOrderId
        ? taskOrderById.get(task.workshopOrderId)
        : undefined;
      if (!order || !order.stageKeys?.length) return task;
      let waitingForStage: string | undefined;
      if (task.status === "waiting") {
        const previousStageKey =
          order.stageKeys[order.stageKeys.indexOf(task.stage) - 1];
        if (previousStageKey) {
          waitingForStage =
            getWorkshopStages(
              stageSettingsByWorkshop.get(order.workshopId),
              true,
            ).find((stage) => stage.key === previousStageKey)?.label ??
            previousStageKey;
        }
      }
      return projectWorkerStageTask(
        task,
        projectStageOrderSummary(order, waitingForStage),
      ) as unknown as typeof task;
    };
    availableTasks = availableTasks.map(addSafeStageOrderSummary);
    workerTasks = workerTasks.map(addSafeStageOrderSummary);
  }
  let workshopOrders =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select({
            ...getTableColumns(qworxWorkshopOrders),
            workshopName: qworxWorkshops.name,
          })
          .from(qworxWorkshopOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopOrders.workshopId),
          )
          .where(eq(qworxWorkshopOrders.workshopId, workshop.id))
          .orderBy(desc(qworxWorkshopOrders.createdAt))
      : profile?.role === "worker" && memberWorkshopIds.length
        ? await db
            .select({
              ...getTableColumns(qworxWorkshopOrders),
              workshopName: qworxWorkshops.name,
            })
            .from(qworxWorkshopOrders)
            .innerJoin(
              qworxWorkshops,
              eq(qworxWorkshops.id, qworxWorkshopOrders.workshopId),
            )
            .where(
              and(
                inArray(qworxWorkshopOrders.workshopId, memberWorkshopIds),
                or(
                  and(
                    eq(qworxWorkshopOrders.status, "available"),
                    eq(qworxWorkshopOrders.assignmentMode, "open"),
                  ),
                  eq(qworxWorkshopOrders.workerId, userId),
                ),
              ),
            )
            .orderBy(desc(qworxWorkshopOrders.createdAt))
        : [];
  if (profile?.role === "workshopOwner" && workshop) {
    workshopOrders = await Promise.all(
      workshopOrders.map(async (order) => {
        if (order.trackingToken) return order;
        const candidate = randomBytes(32).toString("base64url");
        const [saved] = await db
          .update(qworxWorkshopOrders)
          .set({ trackingToken: candidate })
          .where(
            and(
              eq(qworxWorkshopOrders.id, order.id),
              isNull(qworxWorkshopOrders.trackingToken),
            ),
          )
          .returning({ trackingToken: qworxWorkshopOrders.trackingToken });
        if (saved) return { ...order, trackingToken: saved.trackingToken };
        const [latest] = await db
          .select({ trackingToken: qworxWorkshopOrders.trackingToken })
          .from(qworxWorkshopOrders)
          .where(eq(qworxWorkshopOrders.id, order.id));
        return { ...order, trackingToken: latest?.trackingToken ?? null };
      }),
    );
  }
  if (profile?.role === "worker") {
    workshopOrders = workshopOrders.filter(
      (order) => !(order.stageKeys?.length ?? 0),
    );
  }
  const workshopOrderIds = workshopOrders.map((order) => order.id);
  const workshopOrderMaterials = workshopOrderIds.length
    ? await db
        .select({
          id: qworxWorkshopOrderMaterials.id,
          orderId: qworxWorkshopOrderMaterials.orderId,
          inventoryItemId: qworxWorkshopOrderMaterials.inventoryItemId,
          itemName: qworxWorkshopOrderMaterials.itemName,
          category: qworxWorkshopOrderMaterials.category,
          unit: qworxWorkshopOrderMaterials.unit,
          quantity: qworxWorkshopOrderMaterials.quantity,
          deductedAt: qworxWorkshopOrderMaterials.deductedAt,
          availableQuantity: qworxInventoryItems.quantity,
        })
        .from(qworxWorkshopOrderMaterials)
        .leftJoin(
          qworxInventoryItems,
          eq(
            qworxInventoryItems.id,
            qworxWorkshopOrderMaterials.inventoryItemId,
          ),
        )
        .where(inArray(qworxWorkshopOrderMaterials.orderId, workshopOrderIds))
        .orderBy(asc(qworxWorkshopOrderMaterials.createdAt))
    : [];
  const workshopOrderEvents = workshopOrderIds.length
    ? await db
        .select()
        .from(qworxWorkshopOrderEvents)
        .where(inArray(qworxWorkshopOrderEvents.orderId, workshopOrderIds))
        .orderBy(asc(qworxWorkshopOrderEvents.createdAt))
    : [];
  const enrichedWorkshopOrders = workshopOrders.map((order) => ({
    ...order,
    materials: workshopOrderMaterials
      .filter((material) => material.orderId === order.id)
      .map((material) => ({
        inventoryItemId: material.inventoryItemId,
        itemName: material.itemName,
        category: material.category,
        unit: material.unit,
        quantity: material.quantity,
        availableQuantity: material.availableQuantity,
        deducted: material.deductedAt !== null,
      })),
    events: workshopOrderEvents
      .filter((event) => event.orderId === order.id)
      .map((event) => ({
        id: event.id,
        actorId: event.actorId,
        actorName: event.actorName,
        status: event.status,
        note: event.note,
        createdAt: event.createdAt,
      })),
  }));
  const visibleWorkshopOrders =
    profile?.role === "worker"
      ? enrichedWorkshopOrders
          .filter((order) => !order.stageKeys?.length)
          .map((order) => ({
          id: order.id,
          workshopId: order.workshopId,
          workshopName: order.workshopName,
          title: order.title,
          modelName: order.modelName,
          shape: order.shape,
          dimensions: order.dimensions,
          specialty: order.specialty,
          notes: order.notes,
          deliveryDate: order.deliveryDate,
          priority: order.priority,
          assignmentMode: order.assignmentMode,
          status: order.status,
          workerId: order.workerId,
          quantity: order.quantity,
          productUnit: order.productUnit,
          producedQuantity: order.producedQuantity,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          materials: order.materials.map(
            ({ availableQuantity: _available, ...material }) => material,
          ),
          events: order.events,
          }))
      : enrichedWorkshopOrders;
  const activeWorkCounts =
    memberWorkshopIds.length || workshop
      ? await db
          .select({
            workshopId: qworxWorkshopOrders.workshopId,
            workshopName: qworxWorkshops.name,
            workerId: qworxWorkshopOrders.workerId,
            workerName: qworxProfiles.name,
            count: sql<number>`count(*)::int`,
          })
          .from(qworxWorkshopOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopOrders.workshopId),
          )
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshopOrders.workerId),
          )
          .where(
            and(
              workshop
                ? eq(qworxWorkshopOrders.workshopId, workshop.id)
                : inArray(qworxWorkshopOrders.workshopId, memberWorkshopIds),
              inArray(qworxWorkshopOrders.status, ["reserved", "inProgress"]),
              isNotNull(qworxWorkshopOrders.workerId),
            ),
          )
          .groupBy(
            qworxWorkshopOrders.workshopId,
            qworxWorkshops.name,
            qworxWorkshopOrders.workerId,
            qworxProfiles.name,
          )
      : [];
  const relations = workshop
    ? await db
        .select({ profile: qworxProfiles, membership: qworxMemberships })
        .from(qworxMemberships)
        .innerJoin(
          qworxProfiles,
          eq(qworxProfiles.id, qworxMemberships.workerId),
        )
        .where(eq(qworxMemberships.workshopId, workshop.id))
    : await Promise.all(
        memberships.map(async (membership) => {
          const [item] = await db
            .select()
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, membership.workshopId));
          return item ? { workshop: item, membership } : null;
        }),
      ).then((items) => items.filter(Boolean));
  const posts = await postsForWorker(userId, userId);
  const applications = await db
    .select()
    .from(qworxApplications)
    .where(eq(qworxApplications.workerId, userId))
    .orderBy(desc(qworxApplications.createdAt));
  const payrollSource =
    profile?.role === "workshopOwner" || profile?.role === "sewing"
      ? ownTasks
      : workerTasks;
  const settingsByWorkshop = new Map(
    workshopSettings.map((settings) => [settings.workshopId, settings]),
  );
  const payroll = payrollSource
    .filter(
      (task) =>
        task.status === "completed" && task.completedAt && !task.settledAt,
    )
    .map((task) => {
      const settings = settingsByWorkshop.get(task.workshopId);
      return {
        ...task,
        payrollPeriod: task.completedAt
          ? payrollPeriodFor(
              task.completedAt,
              settings as WorkshopPayrollSettings | undefined,
            )
          : null,
      };
    });
  const inventory =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxInventoryItems)
          .where(eq(qworxInventoryItems.workshopId, workshop.id))
      : [];
  const rawWorkshopModels =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxWorkshopModels)
          .where(eq(qworxWorkshopModels.workshopId, workshop.id))
          .orderBy(asc(qworxWorkshopModels.name))
      : [];
  const workshopSalons =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxWorkshopSalons)
          .where(eq(qworxWorkshopSalons.workshopId, workshop.id))
          .orderBy(asc(qworxWorkshopSalons.name))
      : [];
  const workshopSalonNames = new Map(
    workshopSalons.map((salon) => [salon.id, salon.name]),
  );
  const workshopModelItems = rawWorkshopModels.length
    ? await db
        .select()
        .from(qworxWorkshopModelItems)
        .where(
          inArray(
            qworxWorkshopModelItems.modelId,
            rawWorkshopModels.map((model) => model.id),
          ),
        )
    : [];
  const modelItemsById = new Map<string, typeof workshopModelItems>();
  for (const item of workshopModelItems) {
    modelItemsById.set(item.modelId, [
      ...(modelItemsById.get(item.modelId) ?? []),
      item,
    ]);
  }
  const workshopModels = rawWorkshopModels.map((model) => ({
    ...model,
    salonName: model.salonId
      ? workshopSalonNames.get(model.salonId) ?? model.name
      : null,
    materialItems: modelItemsById.get(model.id) ?? [],
  }));
  const materialCosts =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxWorkshopMaterialCosts)
          .where(eq(qworxWorkshopMaterialCosts.workshopId, workshop.id))
      : [];
  const inventoryMovements =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxInventoryMovements)
          .where(eq(qworxInventoryMovements.workshopId, workshop.id))
          .orderBy(desc(qworxInventoryMovements.createdAt))
          .limit(30)
      : [];
  const purchaseOrders =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxPurchaseOrders)
          .where(eq(qworxPurchaseOrders.workshopId, workshop.id))
          .orderBy(desc(qworxPurchaseOrders.createdAt))
      : [];
  const supplierOrders =
    profile?.role === "supplier"
      ? await db
          .select({
            id: qworxPurchaseOrders.id,
            workshopId: qworxPurchaseOrders.workshopId,
            supplierId: qworxPurchaseOrders.supplierId,
            offerId: qworxPurchaseOrders.offerId,
            supplierName: qworxPurchaseOrders.supplierName,
            itemId: qworxPurchaseOrders.itemId,
            materialName: qworxPurchaseOrders.materialName,
            quantity: qworxPurchaseOrders.quantity,
            totalPrice: qworxPurchaseOrders.totalPrice,
            commissionAmount: qworxPurchaseOrders.commissionAmount,
            status: qworxPurchaseOrders.status,
            createdAt: qworxPurchaseOrders.createdAt,
            receivedAt: qworxPurchaseOrders.receivedAt,
            workshopName: qworxWorkshops.name,
          })
          .from(qworxPurchaseOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxPurchaseOrders.workshopId),
          )
          .where(eq(qworxPurchaseOrders.supplierId, userId))
          .orderBy(desc(qworxPurchaseOrders.createdAt))
      : [];
  const linkedWorkshops =
    profile?.role === "supplier"
      ? await db
          .select({
            id: qworxWorkshops.id,
            name: qworxWorkshops.name,
            publicCode: qworxWorkshops.publicCode,
            city: qworxProfiles.city,
            linkedAt: qworxWorkshopSuppliers.linkedAt,
          })
          .from(qworxWorkshopSuppliers)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopSuppliers.workshopId),
          )
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(eq(qworxWorkshopSuppliers.supplierId, userId))
          .orderBy(desc(qworxWorkshopSuppliers.linkedAt))
      : [];
  const linkedSuppliers = workshop
    ? await db
        .select({
          id: qworxProfiles.id,
          name: sql<string>`coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})`,
          city: qworxProfiles.city,
          avatarUrl: qworxProfiles.avatarUrl,
          linkedAt: qworxWorkshopSuppliers.linkedAt,
        })
        .from(qworxWorkshopSuppliers)
        .innerJoin(
          qworxProfiles,
          eq(qworxProfiles.id, qworxWorkshopSuppliers.supplierId),
        )
        .where(eq(qworxWorkshopSuppliers.workshopId, workshop.id))
        .orderBy(desc(qworxWorkshopSuppliers.linkedAt))
    : [];
  const supplierOffers =
    profile?.role === "workshopOwner"
      ? await db
          .select()
          .from(qworxSupplierOffers)
          .orderBy(desc(qworxSupplierOffers.createdAt))
      : profile?.role === "supplier"
        ? await db
            .select()
            .from(qworxSupplierOffers)
            .where(eq(qworxSupplierOffers.supplierId, userId))
            .orderBy(desc(qworxSupplierOffers.createdAt))
        : [];
  const supplierDebts =
    profile?.role === "supplier"
      ? await db
          .select({
            id: qworxSupplierDebts.id,
            workshopId: qworxSupplierDebts.workshopId,
            invoiceId: qworxSupplierDebts.invoiceId,
            workshopDebtId: qworxSupplierDebts.workshopDebtId,
            amount: qworxSupplierDebts.amount,
            paidAmount: qworxSupplierDebts.paidAmount,
            note: qworxSupplierDebts.note,
            dueDate: qworxSupplierDebts.dueDate,
            createdAt: qworxSupplierDebts.createdAt,
            workshopName: qworxWorkshops.name,
          })
          .from(qworxSupplierDebts)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxSupplierDebts.workshopId),
          )
          .where(eq(qworxSupplierDebts.supplierId, userId))
          .orderBy(desc(qworxSupplierDebts.createdAt))
      : [];
  const workshopDirectory =
    profile?.role === "supplier"
      ? linkedWorkshops.map(({ id, name }) => ({ id, name }))
      : [];
  const supplierProducts =
    profile?.role === "supplier"
      ? await db
          .select()
          .from(qworxSupplierProducts)
          .where(eq(qworxSupplierProducts.supplierId, userId))
          .orderBy(desc(qworxSupplierProducts.createdAt))
      : [];
  const supplierInvoices =
    profile?.role === "supplier"
      ? await db
          .select()
          .from(qworxSupplierInvoices)
          .where(eq(qworxSupplierInvoices.supplierId, userId))
          .orderBy(desc(qworxSupplierInvoices.createdAt))
      : [];
  const supplierInvoiceIds = supplierInvoices.map((invoice) => invoice.id);
  const supplierInvoiceItems = supplierInvoiceIds.length
    ? await db
        .select()
        .from(qworxSupplierInvoiceItems)
        .where(inArray(qworxSupplierInvoiceItems.invoiceId, supplierInvoiceIds))
        .orderBy(asc(qworxSupplierInvoiceItems.createdAt))
    : [];
  const supplierPayables =
    profile?.role === "supplier"
      ? await db
          .select()
          .from(qworxSupplierPayables)
          .where(eq(qworxSupplierPayables.supplierId, userId))
          .orderBy(desc(qworxSupplierPayables.createdAt))
      : [];
  const supplierMoneyMovements =
    profile?.role === "supplier"
      ? await db
          .select()
          .from(qworxSupplierMoneyMovements)
          .where(eq(qworxSupplierMoneyMovements.supplierId, userId))
          .orderBy(desc(qworxSupplierMoneyMovements.createdAt))
          .limit(100)
      : [];
  const [supplierFinanceTotals] =
    profile?.role === "supplier"
      ? await db
          .select({
            totalIncome: sql<string>`coalesce(sum(case when ${qworxSupplierMoneyMovements.kind} = 'income' then ${qworxSupplierMoneyMovements.amount} else 0 end), 0)::text`,
            totalExpenses: sql<string>`coalesce(sum(case when ${qworxSupplierMoneyMovements.kind} = 'expense' then ${qworxSupplierMoneyMovements.amount} else 0 end), 0)::text`,
          })
          .from(qworxSupplierMoneyMovements)
          .where(eq(qworxSupplierMoneyMovements.supplierId, userId))
      : [{ totalIncome: "0", totalExpenses: "0" }];
  const supplierFinanceSummary = {
    totalIncome: supplierFinanceTotals.totalIncome,
    totalExpenses: supplierFinanceTotals.totalExpenses,
    balance: (
      Number(supplierFinanceTotals.totalIncome) -
      Number(supplierFinanceTotals.totalExpenses)
    ).toFixed(2),
  };
  const supplierDirectory = await db
    .select({
      id: qworxProfiles.id,
      name: sql<string>`coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})`,
      city: qworxProfiles.city,
      bio: qworxProfiles.bio,
      phone: qworxProfiles.phone,
      avatarUrl: qworxProfiles.avatarUrl,
      coverUrl: qworxProfiles.coverUrl,
      storeName: qworxProfiles.storeName,
      supplierCategory: qworxProfiles.supplierCategory,
      supplierPaymentTerms: qworxProfiles.supplierPaymentTerms,
      supplierDeliveryAvailable: qworxProfiles.supplierDeliveryAvailable,
      supplierDeliveryDetails: qworxProfiles.supplierDeliveryDetails,
    })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.role, "supplier"));
  const profileDirectory = await db
    .select({
      id: qworxProfiles.id,
      role: qworxProfiles.role,
      name: sql<string>`CASE WHEN ${qworxProfiles.role} = 'supplier'
      THEN coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})
      ELSE ${qworxProfiles.name} END`,
      city: qworxProfiles.city,
      bio: qworxProfiles.bio,
      avatarUrl: qworxProfiles.avatarUrl,
    })
    .from(qworxProfiles)
    .where(
      inArray(qworxProfiles.role, [
        "supplier",
        "worker",
        "customer",
        "showroom",
        "workshopOwner",
        "transporter",
      ]),
    )
    .orderBy(desc(qworxProfiles.updatedAt))
    .limit(200);
  const savedProfiles = await db
    .select({
      id: qworxProfiles.id,
      role: qworxProfiles.role,
      name: sql<string>`CASE WHEN ${qworxProfiles.role} = 'supplier'
      THEN coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})
      ELSE ${qworxProfiles.name} END`,
      avatarUrl: qworxProfiles.avatarUrl,
      city: qworxProfiles.city,
    })
    .from(qworxSavedProfiles)
    .innerJoin(
      qworxProfiles,
      eq(qworxProfiles.id, qworxSavedProfiles.profileId),
    )
    .where(eq(qworxSavedProfiles.userId, userId))
    .orderBy(desc(qworxSavedProfiles.createdAt));
  const followingProfiles = await db
    .select({
      id: qworxProfiles.id,
      role: qworxProfiles.role,
      name: sql<string>`CASE WHEN ${qworxProfiles.role} = 'supplier'
      THEN coalesce(nullif(${qworxProfiles.storeName}, ''), ${qworxProfiles.name})
      ELSE ${qworxProfiles.name} END`,
      city: qworxProfiles.city,
      bio: qworxProfiles.bio,
      avatarUrl: qworxProfiles.avatarUrl,
    })
    .from(qworxFollows)
    .innerJoin(
      qworxProfiles,
      eq(qworxProfiles.id, qworxFollows.followedProfileId),
    )
    .where(eq(qworxFollows.followerId, userId))
    .orderBy(desc(qworxFollows.createdAt));
  const activeStories = await db
    .select({
      id: qworxStories.id,
      authorId: qworxStories.authorId,
      authorName: qworxProfiles.name,
      authorRole: qworxProfiles.role,
      authorAvatarUrl: qworxProfiles.avatarUrl,
      caption: qworxStories.caption,
      mediaUrl: qworxStories.mediaUrl,
      mediaType: qworxStories.mediaType,
      visibility: qworxStories.visibility,
      createdAt: qworxStories.createdAt,
      expiresAt: qworxStories.expiresAt,
      viewCount: sql<number>`(select count(*)::int from qworx_story_views where story_id = ${qworxStories.id})`,
    })
    .from(qworxStories)
    .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxStories.authorId))
    .where(
      and(
        gte(qworxStories.expiresAt, new Date()),
        or(
          eq(qworxStories.visibility, "public"),
          eq(qworxStories.authorId, userId),
        ),
      ),
    )
    .orderBy(
      sql<number>`CASE WHEN EXISTS (
        SELECT 1 FROM qworx_follows
        WHERE follower_id = ${userId} AND followed_profile_id = ${qworxStories.authorId}
      ) THEN 0 ELSE 1 END`,
      desc(qworxStories.createdAt),
    )
    .limit(40);

  const sewingPartnerLinks =
    profile?.role === "workshopOwner" && workshop
      ? await db
          .select()
          .from(qworxWorkshopPartners)
          .where(eq(qworxWorkshopPartners.partnerWorkshopId, workshop.id))
      : [];
  const sewingOwnedWorkshopIds =
    profile?.role === "sewing" && workshop
      ? [workshop.id]
      : profile?.role === "workshopOwner"
        ? sewingPartnerLinks.map((link) => link.sewingWorkshopId)
        : memberWorkshopIds;
  const sewingModels = sewingOwnedWorkshopIds.length
    ? await db
        .select({
          ...getTableColumns(qworxSewingModels),
          workshopName: qworxWorkshops.name,
        })
        .from(qworxSewingModels)
        .innerJoin(
          qworxWorkshops,
          eq(qworxWorkshops.id, qworxSewingModels.workshopId),
        )
        .where(inArray(qworxSewingModels.workshopId, sewingOwnedWorkshopIds))
        .orderBy(asc(qworxSewingModels.name))
    : [];
  const sewingOrdersRaw =
    sewingOwnedWorkshopIds.length &&
    ["sewing", "worker", "workshopOwner"].includes(profile?.role ?? "")
      ? await db
          .select({
            ...getTableColumns(qworxSewingOrders),
            workshopName: qworxWorkshops.name,
          })
          .from(qworxSewingOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxSewingOrders.workshopId),
          )
          .where(
            profile?.role === "workshopOwner" && workshop
              ? eq(qworxSewingOrders.partnerWorkshopId, workshop.id)
              : profile?.role === "worker"
                ? and(
                    inArray(
                      qworxSewingOrders.workshopId,
                      sewingOwnedWorkshopIds,
                    ),
                    ne(qworxSewingOrders.status, "completed"),
                  )
                : inArray(qworxSewingOrders.workshopId, sewingOwnedWorkshopIds),
          )
          .orderBy(desc(qworxSewingOrders.createdAt))
      : [];
  const sewingWorkerRoles = new Map(
    memberships.map((membership) => [
      membership.workshopId,
      {
        roles: membership.sewingRoles ?? [],
        canConfirmReceipt: membership.canConfirmSewingReceipt,
      },
    ]),
  );
  const visibleSewingOrders =
    profile?.role === "worker"
      ? sewingOrdersRaw.filter(
          (order) =>
            order.workerId === userId ||
            ((sewingWorkerRoles.get(order.workshopId)?.roles ?? []).includes(
              order.currentStage,
            ) &&
              order.status === "available") ||
            (Boolean(
              sewingWorkerRoles.get(order.workshopId)?.canConfirmReceipt,
            ) &&
              order.status === "awaitingFabric" &&
              !order.receivedAt),
        )
      : sewingOrdersRaw;
  const sewingOrderIds = visibleSewingOrders.map((order) => order.id);
  const sewingSteps = sewingOrderIds.length
    ? await db
        .select({
          ...getTableColumns(qworxSewingOrderSteps),
          workerName: qworxProfiles.name,
        })
        .from(qworxSewingOrderSteps)
        .leftJoin(
          qworxProfiles,
          eq(qworxProfiles.id, qworxSewingOrderSteps.workerId),
        )
        .where(inArray(qworxSewingOrderSteps.orderId, sewingOrderIds))
        .orderBy(asc(qworxSewingOrderSteps.createdAt))
    : [];
  const sewingOrders = visibleSewingOrders.map((order) => ({
    ...order,
    steps: sewingSteps
      .filter((step) => step.orderId === order.id)
      .map((step) => ({
        id: step.id,
        stage: step.stage,
        workerId: step.workerId,
        workerName: step.workerName,
        status: step.status,
        completedAt: step.completedAt,
      })),
  }));
  const sewingWeeklySource =
    profile?.role === "sewing" && workshop
      ? eq(qworxSewingWeeklyEntries.workshopId, workshop.id)
      : profile?.role === "worker"
        ? eq(qworxSewingWeeklyEntries.workerId, userId)
        : null;
  const sewingWeeklyEntries = sewingWeeklySource
    ? await db
        .select({
          ...getTableColumns(qworxSewingWeeklyEntries),
          workerName: qworxProfiles.name,
          orderTitle: qworxSewingOrders.title,
        })
        .from(qworxSewingWeeklyEntries)
        .innerJoin(
          qworxProfiles,
          eq(qworxProfiles.id, qworxSewingWeeklyEntries.workerId),
        )
        .innerJoin(
          qworxSewingOrders,
          eq(qworxSewingOrders.id, qworxSewingWeeklyEntries.orderId),
        )
        .where(
          and(
            sewingWeeklySource,
            gte(qworxSewingWeeklyEntries.workDate, sewingWeekStartDate()),
          ),
        )
        .orderBy(
          desc(qworxSewingWeeklyEntries.workDate),
          desc(qworxSewingWeeklyEntries.createdAt),
        )
        .limit(100)
    : [];
  const showroomInventory =
    profile?.role === "showroom"
      ? await db
          .select()
          .from(qworxShowroomInventory)
          .where(eq(qworxShowroomInventory.showroomId, userId))
          .orderBy(desc(qworxShowroomInventory.updatedAt))
      : [];
  const showroomOrders =
    profile?.role === "showroom"
      ? await db
          .select()
          .from(qworxShowroomOrders)
          .where(eq(qworxShowroomOrders.showroomId, userId))
          .orderBy(desc(qworxShowroomOrders.createdAt))
      : [];
  const showroomInventoryMovements =
    profile?.role === "showroom"
      ? await db
          .select({
            id: qworxShowroomInventoryMovements.id,
            inventoryItemId: qworxShowroomInventoryMovements.inventoryItemId,
            orderId: qworxShowroomInventoryMovements.orderId,
            kind: qworxShowroomInventoryMovements.kind,
            quantity: qworxShowroomInventoryMovements.quantity,
            note: qworxShowroomInventoryMovements.note,
            createdAt: qworxShowroomInventoryMovements.createdAt,
          })
          .from(qworxShowroomInventoryMovements)
          .where(eq(qworxShowroomInventoryMovements.showroomId, userId))
          .orderBy(desc(qworxShowroomInventoryMovements.createdAt))
          .limit(100)
      : [];
  const showroomMoneyMovements =
    profile?.role === "showroom"
      ? await db
          .select()
          .from(qworxShowroomMoneyMovements)
          .where(eq(qworxShowroomMoneyMovements.showroomId, userId))
          .orderBy(desc(qworxShowroomMoneyMovements.createdAt))
          .limit(100)
      : [];
  const showroomDebts =
    profile?.role === "showroom"
      ? await db
          .select()
          .from(qworxShowroomDebts)
          .where(eq(qworxShowroomDebts.showroomId, userId))
          .orderBy(desc(qworxShowroomDebts.createdAt))
          .limit(100)
      : [];
  const rawTransportTripRows =
    profile?.role === "transporter"
      ? await db
          .select()
          .from(qworxTransportTrips)
          .where(
            or(
              eq(qworxTransportTrips.transporterId, userId),
              and(
                isNull(qworxTransportTrips.transporterId),
                eq(qworxTransportTrips.status, "available"),
              ),
            ),
          )
          .orderBy(desc(qworxTransportTrips.createdAt))
          .limit(100)
      : profile &&
          ["supplier", "workshopOwner", "sewing", "showroom"].includes(
            profile.role,
          )
        ? await db
            .select()
            .from(qworxTransportTrips)
            .where(eq(qworxTransportTrips.requesterId, userId))
            .orderBy(desc(qworxTransportTrips.createdAt))
            .limit(100)
        : [];
  const transportTripRows =
    profile?.role === "transporter"
      ? rawTransportTripRows.filter(
          (trip) =>
            trip.transporterId === userId ||
            transporterCanServe(profile.profileDetails, trip),
        )
      : rawTransportTripRows;
  const transportProfileIds = [
    ...new Set(
      transportTripRows.flatMap((trip) => [
        trip.requesterId,
        ...(trip.transporterId ? [trip.transporterId] : []),
      ]),
    ),
  ];
  const transportProfiles = transportProfileIds.length
    ? await db
        .select({
          id: qworxProfiles.id,
          name: qworxProfiles.name,
          avatarUrl: qworxProfiles.avatarUrl,
          city: qworxProfiles.city,
          phone: qworxProfiles.phone,
        })
        .from(qworxProfiles)
        .where(inArray(qworxProfiles.id, transportProfileIds))
    : [];
  const transportEvents = transportTripRows.length
    ? await db
        .select()
        .from(qworxTransportTripEvents)
        .where(
          inArray(
            qworxTransportTripEvents.tripId,
            transportTripRows.map((trip) => trip.id),
          ),
        )
        .orderBy(desc(qworxTransportTripEvents.createdAt))
    : [];
  const transportProfileById = new Map(
    transportProfiles.map((item) => [item.id, item]),
  );
  const transportTrips = transportTripRows.map((trip) => {
    const requester = transportProfileById.get(trip.requesterId);
    const transporter = trip.transporterId
      ? transportProfileById.get(trip.transporterId)
      : undefined;
    const {
      requesterId: _requesterId,
      clientRequestId: _clientRequestId,
      workshopId: _workshopId,
      workshopOrderId: _workshopOrderId,
      ...publicTrip
    } = trip;
    return {
      ...publicTrip,
      quantity: Number(trip.quantity),
      agreedAmount: Number(trip.agreedAmount),
      requester: requester
        ? {
            id: requester.id,
            name: requester.name,
            avatarUrl: requester.avatarUrl,
            city: requester.city,
          }
        : null,
      transporter: transporter
        ? {
            id: transporter.id,
            name: transporter.name,
            avatarUrl: transporter.avatarUrl,
            city: transporter.city,
          }
        : null,
      requesterPhone:
        profile?.role === "transporter" && trip.transporterId === userId
          ? (requester?.phone ?? "")
          : "",
      events: transportEvents
        .filter((event) => event.tripId === trip.id)
        .map((event) => ({
          id: event.id,
          actorName: event.actorName,
          status: event.status,
          note: event.note,
          createdAt: event.createdAt,
        })),
    };
  });
  const [transporterCodeRow] =
    profile?.role === "transporter"
      ? await db
          .select({ code: qworxTransporterCodes.code })
          .from(qworxTransporterCodes)
          .where(eq(qworxTransporterCodes.transporterId, userId))
      : [];

  res.json(
    GetQworxStateResponse.parse({
      profile: profile ?? null,
      workshop: workshop ?? null,
      relations,
      tasks:
        profile?.role === "workshopOwner" || profile?.role === "sewing"
          ? ownTasks
          : workerTasks,
      availableTasks,
      workshopOrders: visibleWorkshopOrders,
      sewingModels:
        profile?.role === "sewing" || profile?.role === "workshopOwner"
          ? sewingModels
          : [],
      sewingOrders,
      sewingSteps,
      sewingWeeklyEntries,
      transportTrips,
      transporterCode: transporterCodeRow?.code ?? null,
      sewingPartners:
        profile?.role === "sewing" && workshop
          ? await db
              .select({
                workshopId: qworxWorkshops.id,
                name: qworxWorkshops.name,
                publicCode: qworxWorkshops.publicCode,
                city: qworxProfiles.city,
                linkedAt: qworxWorkshopPartners.linkedAt,
              })
              .from(qworxWorkshopPartners)
              .innerJoin(
                qworxWorkshops,
                eq(qworxWorkshops.id, qworxWorkshopPartners.partnerWorkshopId),
              )
              .innerJoin(
                qworxProfiles,
                eq(qworxProfiles.id, qworxWorkshops.ownerId),
              )
              .where(eq(qworxWorkshopPartners.sewingWorkshopId, workshop.id))
              .orderBy(desc(qworxWorkshopPartners.linkedAt))
          : profile?.role === "workshopOwner" && workshop
            ? await db
                .select({
                  workshopId: qworxWorkshopPartners.sewingWorkshopId,
                  name: qworxWorkshops.name,
                  publicCode: sql<null>`null`,
                  city: qworxProfiles.city,
                  linkedAt: qworxWorkshopPartners.linkedAt,
                })
                .from(qworxWorkshopPartners)
                .innerJoin(
                  qworxWorkshops,
                  eq(qworxWorkshops.id, qworxWorkshopPartners.sewingWorkshopId),
                )
                .innerJoin(
                  qworxProfiles,
                  eq(qworxProfiles.id, qworxWorkshops.ownerId),
                )
                .where(
                  eq(qworxWorkshopPartners.partnerWorkshopId, workshop.id),
                )
                .orderBy(desc(qworxWorkshopPartners.linkedAt))
          : [],
      workshopModels,
      workshopSalons,
      materialCosts,
      activeWorkCounts,
      applications,
      posts,
      feedPosts,
      payroll,
      workshopSettings,
      workshopStagePrices,
      workshopModelStagePrices,
      workerDirectory,
      inventory,
      showroomInventory,
      showroomOrders,
      showroomInventoryMovements,
      showroomMoneyMovements,
      showroomDebts,
      inventoryMovements,
      purchaseOrders,
      supplierOrders,
      supplierOffers,
      supplierProducts,
      supplierDebts,
      supplierInvoices,
      supplierInvoiceItems,
      supplierPayables,
      supplierMoneyMovements,
      supplierFinanceSummary,
      workshopDirectory,
      linkedWorkshops,
      linkedSuppliers,
      supplierDirectory,
      profileDirectory,
      savedProfiles,
      followingProfiles,
      activeStories,
    }),
  );
});

router.post(
  "/qworx/state",
  qworxStateWriteRateLimit,
  async (req, res): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Sign in required" });
      return;
    }
    const parsed = QworxActionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const data = parsed.data.data as Record<string, unknown>;
    const action = parsed.data.action;
    let result: Record<string, unknown> = {};

    if (action === "saveProfile") {
      const role = [
        "workshopOwner",
        "worker",
        "supplier",
        "transporter",
        "showroom",
        "customer",
        "sewing",
        "wood",
        "metal",
      ].includes(String(data.role))
        ? String(data.role)
        : null;
      const name = text(data.name, 100);
      if (!role || !name) {
        res.status(400).json({ error: "Role and name are required" });
        return;
      }
      const [existingProfile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const selectableRoles = new Set([
        "workshopOwner",
        "sewing",
        "worker",
        "showroom",
        "customer",
      ]);
      if (
        (existingProfile && existingProfile.role !== role) ||
        (!existingProfile && !selectableRoles.has(role))
      ) {
        res
          .status(409)
          .json({ error: "This account is already assigned to another role" });
        return;
      }
      const profile = {
        id: userId,
        role,
        name,
        bio: text(data.bio, 800),
        city: text(data.city, 100),
        specialties: Array.isArray(data.specialties)
          ? data.specialties
              .filter((item): item is string => typeof item === "string")
              .slice(0, 12)
          : [],
        profileDetails: { onboardingStage: "profile" },
        updatedAt: new Date(),
      };
      const [saved] = await db
        .insert(qworxProfiles)
        .values(profile)
        .onConflictDoUpdate({
          target: qworxProfiles.id,
          set: {
            name,
            bio: profile.bio,
            city: profile.city,
            specialties: profile.specialties,
            updatedAt: profile.updatedAt,
          },
          setWhere: eq(qworxProfiles.role, role),
        })
        .returning();
      if (!saved) {
        res
          .status(409)
          .json({ error: "This account is already assigned to another role" });
        return;
      }
      result = { profile: saved };
    } else if (action === "editProfile") {
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (!profile) {
        res.status(404).json({ error: "Profile not found" });
        return;
      }
      const name = text(data.name, 100);
      const phone = text(data.phone, 40);
      const socialLinks =
        data.socialLinks === undefined
          ? profile.socialLinks
          : parseSocialLinks(data.socialLinks);
      if (!name) {
        res.status(400).json({ error: "Name is required" });
        return;
      }
      if (!socialLinks) {
        res
          .status(400)
          .json({ error: "Social links must be valid HTTPS URLs" });
        return;
      }
      let specialties = profile.specialties;
      if (data.specialties !== undefined) {
        if (
          !Array.isArray(data.specialties) ||
          !data.specialties.every((specialty) => typeof specialty === "string")
        ) {
          res.status(400).json({ error: "Valid specialties are required" });
          return;
        }
        specialties = [
          ...new Set(
            data.specialties
              .map((specialty) => text(specialty, 80))
              .filter(Boolean),
          ),
        ].slice(0, 12);
      }
      let profileDetails = profile.profileDetails ?? {};
      try {
        if (data.profileDetails !== undefined) {
          profileDetails = profileDetailsFor(
            profile.role,
            data.profileDetails,
            profileDetails,
          );
        }
      } catch (error) {
        res.status(400).json({
          error:
            error instanceof Error
              ? error.message
              : "Invalid professional profile details",
        });
        return;
      }
      const supplierCategory =
        profile.role === "supplier" && data.supplierCategory !== undefined
          ? text(data.supplierCategory, 40)
          : profile.supplierCategory;
      let nextSupplierTerms = profile.supplierPaymentTerms;
      if (
        profile.role === "supplier" &&
        data.supplierPaymentTerms !== undefined
      ) {
        const suppliedTerms = data.supplierPaymentTerms;
        if (
          !Array.isArray(suppliedTerms) ||
          !suppliedTerms.every(
            (term): term is string =>
              typeof term === "string" && supplierPaymentTerms.has(term),
          )
        ) {
          res
            .status(400)
            .json({ error: "Valid supplier payment terms are required" });
          return;
        }
        nextSupplierTerms = [...new Set(suppliedTerms as string[])];
      }
      const storeName =
        profile.role === "supplier"
          ? data.storeName === undefined
            ? profile.storeName
            : text(data.storeName, 120)
          : profile.storeName;
      if (
        profile.role === "supplier" &&
        (!supplierCategories.has(supplierCategory) ||
          (data.storeName !== undefined &&
            typeof data.storeName !== "string") ||
          (data.supplierDeliveryAvailable !== undefined &&
            typeof data.supplierDeliveryAvailable !== "boolean") ||
          (data.supplierDeliveryDetails !== undefined &&
            typeof data.supplierDeliveryDetails !== "string"))
      ) {
        res.status(400).json({ error: "Valid supplier category is required" });
        return;
      }
      const [saved] = await db
        .update(qworxProfiles)
        .set({
          name,
          bio: text(data.bio, 800),
          city: text(data.city, 120),
          phone,
          avatarUrl: text(data.avatarUrl, 500),
          coverUrl: text(data.coverUrl, 500),
          specialties,
          profileDetails,
          socialLinks,
          ...(profile.role === "supplier"
            ? {
                storeName,
                supplierCategory,
                supplierPaymentTerms: nextSupplierTerms,
                supplierDeliveryAvailable:
                  data.supplierDeliveryAvailable === undefined
                    ? profile.supplierDeliveryAvailable
                    : data.supplierDeliveryAvailable === true,
                supplierDeliveryDetails:
                  data.supplierDeliveryDetails === undefined
                    ? profile.supplierDeliveryDetails
                    : text(data.supplierDeliveryDetails, 240),
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(qworxProfiles.id, userId))
        .returning();
      if (profile.role === "workshopOwner" || profile.role === "sewing") {
        await db
          .update(qworxWorkshops)
          .set({ name })
          .where(eq(qworxWorkshops.ownerId, userId));
      }
      if (profile.role === "supplier") {
        await db
          .update(qworxSupplierOffers)
          .set({ supplierName: storeName || name })
          .where(eq(qworxSupplierOffers.supplierId, userId));
      }
      result = { profile: saved };
    } else if (action === "saveShowroomInventoryItem") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const itemId = text(data.itemId, 36);
      const name = text(data.name, 120);
      const model = text(data.model, 120);
      const suitableFabric = text(data.suitableFabric, 120);
      const quantity = Number(data.quantity);
      const costPrice = Number(data.costPrice ?? 0);
      const salePrice = Number(data.salePrice ?? 0);
      const colors = Array.isArray(data.availableColors)
        ? [
            ...new Set(
              data.availableColors
                .filter((color): color is string => typeof color === "string")
                .map((color) => text(color, 40))
                .filter(Boolean),
            ),
          ]
        : [];
      const unit = text(data.unit, 30) || "قطعة";
      const mediaUrl =
        data.mediaUrl === null ? null : text(data.mediaUrl, 500) || null;
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (
        !name ||
        !Number.isFinite(quantity) ||
        quantity < 0 ||
        quantity > 1_000_000 ||
        !Number.isFinite(costPrice) ||
        costPrice < 0 ||
        !Number.isFinite(salePrice) ||
        salePrice < 0 ||
        colors.length > 30 ||
        (itemId && !isUuid(itemId))
      ) {
        res
          .status(400)
          .json({ error: "Valid showroom item details are required" });
        return;
      }
      const saved = await db.transaction(async (tx) => {
        const existing = itemId
          ? await tx
              .select()
              .from(qworxShowroomInventory)
              .where(
                and(
                  eq(qworxShowroomInventory.id, itemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .for("update")
          : [];
        if (itemId && !existing[0]) return null;
        const oldQuantity = Number(existing[0]?.quantity ?? 0);
        const [item] = existing[0]
          ? await tx
              .update(qworxShowroomInventory)
              .set({
                name,
                model,
                suitableFabric,
                availableColors: colors,
                quantity: quantity.toFixed(2),
                unit,
                costPrice: costPrice.toFixed(2),
                salePrice: salePrice.toFixed(2),
                mediaUrl,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(qworxShowroomInventory.id, itemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .returning()
          : await tx
              .insert(qworxShowroomInventory)
              .values({
                showroomId: userId,
                name,
                model,
                suitableFabric,
                availableColors: colors,
                quantity: quantity.toFixed(2),
                unit,
                costPrice: costPrice.toFixed(2),
                salePrice: salePrice.toFixed(2),
                mediaUrl,
              })
              .returning();
        const difference = quantity - oldQuantity;
        if (!existing[0] || difference !== 0) {
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            kind: existing[0]
              ? difference < 0
                ? "manual_decrease"
                : "manual_increase"
              : "initial_stock",
            quantity: Math.abs(difference || quantity).toFixed(2),
            note: existing[0]
              ? "تعديل يدوي لرصيد المعروض."
              : "إضافة صنف إلى مخزون المعرض.",
          });
        }
        return item;
      });
      if (!saved) {
        res.status(404).json({ error: "Showroom item not found" });
        return;
      }
      result = { item: saved };
    } else if (action === "createShowroomOrder") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      const type = text(data.type, 20);
      const inventoryItemId = text(data.inventoryItemId, 36);
      const counterpartyId = text(data.counterpartyId, 120) || null;
      const counterpartyName = text(data.counterpartyName, 120);
      const title = text(data.title, 140);
      const quantity = Number(data.quantity);
      const totalAmount = Number(data.totalAmount);
      const paidAmount = Number(data.paidAmount ?? 0);
      const note = text(data.note, 500);
      if (
        !["purchase", "sale"].includes(type) ||
        !title ||
        !counterpartyName ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > 1_000_000 ||
        !Number.isFinite(totalAmount) ||
        totalAmount < 0 ||
        totalAmount > 1_000_000_000 ||
        !Number.isFinite(paidAmount) ||
        paidAmount < 0 ||
        paidAmount > totalAmount ||
        (inventoryItemId && !isUuid(inventoryItemId)) ||
        (type === "sale" && !inventoryItemId) ||
        (counterpartyId && counterpartyId === userId)
      ) {
        res
          .status(400)
          .json({ error: "Valid showroom order details are required" });
        return;
      }
      const created = await db.transaction(async (tx) => {
        const [item] = inventoryItemId
          ? await tx
              .select()
              .from(qworxShowroomInventory)
              .where(
                and(
                  eq(qworxShowroomInventory.id, inventoryItemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .for("update")
          : [];
        if (type === "sale" && !item) return { missingItem: true as const };
        if (type === "sale" && Number(item?.quantity ?? 0) < quantity) {
          return { insufficientStock: Number(item?.quantity ?? 0) };
        }
        const [counterparty] = counterpartyId
          ? await tx
              .select({ id: qworxProfiles.id, role: qworxProfiles.role })
              .from(qworxProfiles)
              .where(eq(qworxProfiles.id, counterpartyId))
          : [];
        if (counterpartyId && !counterparty)
          return { missingCounterparty: true as const };
        const purchase = type === "purchase";
        const [order] = await tx
          .insert(qworxShowroomOrders)
          .values({
            showroomId: userId,
            type,
            status: purchase ? "preparing" : "completed",
            inventoryItemId: item?.id ?? null,
            counterpartyId,
            counterpartyName,
            title,
            quantity: quantity.toFixed(2),
            totalAmount: totalAmount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            note,
            ...(!purchase ? { receivedAt: new Date() } : {}),
          })
          .returning();
        if (!purchase && item) {
          await tx
            .update(qworxShowroomInventory)
            .set({
              quantity: sql`${qworxShowroomInventory.quantity} - ${quantity.toFixed(2)}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(qworxShowroomInventory.id, item.id),
                eq(qworxShowroomInventory.showroomId, userId),
                gte(qworxShowroomInventory.quantity, quantity.toFixed(2)),
              ),
            );
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            orderId: order.id,
            kind: "sale",
            quantity: quantity.toFixed(2),
            note: `بيع ${title} إلى ${counterpartyName}.`,
          });
        }
        if (paidAmount > 0) {
          await tx.insert(qworxShowroomMoneyMovements).values({
            showroomId: userId,
            orderId: order.id,
            kind: purchase ? "expense" : "income",
            amount: paidAmount.toFixed(2),
            reason: purchase ? `دفعة شراء: ${title}` : `مبيعات نقدية: ${title}`,
          });
        }
        const remaining = totalAmount - paidAmount;
        if (remaining > 0) {
          await tx.insert(qworxShowroomDebts).values({
            showroomId: userId,
            orderId: order.id,
            counterpartyId,
            counterpartyName,
            direction: purchase ? "payable" : "receivable",
            amount: remaining.toFixed(2),
            note:
              note ||
              (purchase ? "مبلغ متبقٍ للمورّد." : "مبلغ متبقٍ من الزبون."),
          });
        }
        if (counterparty) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: counterparty.id,
            recipientRole: counterparty.role,
            actorName: profile.name,
            kind: purchase ? "showroom_purchase_order" : "showroom_sale_order",
            title: purchase ? "طلب شراء من معرض" : "تم تسجيل بيع من معرض",
            body: `سجّل ${profile.name} ${purchase ? "طلب شراء" : "عملية بيع"}: «${title}».`,
            href: "/notifications",
          });
        }
        return { order };
      });
      if ("missingItem" in created) {
        res.status(404).json({ error: "Showroom item not found" });
        return;
      }
      if ("insufficientStock" in created) {
        res.status(409).json({
          error: "Insufficient showroom stock",
          available: created.insufficientStock,
        });
        return;
      }
      if ("missingCounterparty" in created) {
        res.status(404).json({ error: "Counterparty profile not found" });
        return;
      }
      result = { order: created.order };
    } else if (action === "receiveShowroomOrder") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const orderId = text(data.orderId, 36);
      const status = text(data.status, 20);
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (!isUuid(orderId) || !["inTransit", "received"].includes(status)) {
        res
          .status(400)
          .json({ error: "A valid purchase order status is required" });
        return;
      }
      const outcome = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxShowroomOrders)
          .where(
            and(
              eq(qworxShowroomOrders.id, orderId),
              eq(qworxShowroomOrders.showroomId, userId),
              eq(qworxShowroomOrders.type, "purchase"),
            ),
          )
          .for("update");
        if (!order) return { missing: true as const };
        const allowed =
          (order.status === "preparing" &&
            ["inTransit", "received"].includes(status)) ||
          (order.status === "inTransit" && status === "received");
        if (!allowed) return { conflict: true as const };
        let itemId = order.inventoryItemId;
        if (status === "received") {
          let [item] = itemId
            ? await tx
                .select()
                .from(qworxShowroomInventory)
                .where(
                  and(
                    eq(qworxShowroomInventory.id, itemId),
                    eq(qworxShowroomInventory.showroomId, userId),
                  ),
                )
                .for("update")
            : [];
          if (item) {
            [item] = await tx
              .update(qworxShowroomInventory)
              .set({
                quantity: sql`${qworxShowroomInventory.quantity} + ${order.quantity}`,
                updatedAt: new Date(),
              })
              .where(eq(qworxShowroomInventory.id, item.id))
              .returning();
          } else {
            [item] = await tx
              .insert(qworxShowroomInventory)
              .values({
                showroomId: userId,
                name: order.title,
                model: order.title,
                quantity: order.quantity,
                unit: "قطعة",
                costPrice:
                  Number(order.quantity) > 0
                    ? (
                        Number(order.totalAmount) / Number(order.quantity)
                      ).toFixed(2)
                    : "0",
                salePrice: "0",
              })
              .returning();
            itemId = item.id;
          }
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            orderId: order.id,
            kind: "purchase_received",
            quantity: order.quantity,
            note: `استلام شراء: ${order.title} من ${order.counterpartyName}.`,
          });
        }
        const [updated] = await tx
          .update(qworxShowroomOrders)
          .set({
            status,
            inventoryItemId: itemId,
            ...(status === "received" ? { receivedAt: new Date() } : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxShowroomOrders.id, order.id),
              eq(qworxShowroomOrders.showroomId, userId),
              eq(qworxShowroomOrders.status, order.status),
            ),
          )
          .returning();
        if (!updated) return { conflict: true as const };
        if (order.counterpartyId) {
          const [recipient] = await tx
            .select({
              id: qworxProfiles.id,
              role: qworxProfiles.role,
            })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, order.counterpartyId));
          if (recipient) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: recipient.id,
              recipientRole: recipient.role,
              actorName: profile.name,
              kind: "showroom_purchase_status",
              title:
                status === "received"
                  ? "تم تأكيد استلام الطلبية"
                  : "الطلبية في الطريق",
              body: `حدّث ${profile.name} حالة «${order.title}» إلى ${status === "received" ? "تم الاستلام" : "قيد النقل"}.`,
              href: "/notifications",
            });
          }
        }
        return { order: updated };
      });
      if ("missing" in outcome) {
        res.status(404).json({ error: "Showroom purchase order not found" });
        return;
      }
      if ("conflict" in outcome) {
        res.status(409).json({ error: "Showroom order status has changed" });
        return;
      }
      result = { order: outcome.order };
    } else if (action === "settleShowroomDebt") {
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const debtId = text(data.debtId, 36);
      const amount = Number(data.amount);
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (!isUuid(debtId) || !Number.isFinite(amount) || amount <= 0) {
        res
          .status(400)
          .json({ error: "Valid debt and payment amount are required" });
        return;
      }
      const settled = await db.transaction(async (tx) => {
        const [debt] = await tx
          .select()
          .from(qworxShowroomDebts)
          .where(
            and(
              eq(qworxShowroomDebts.id, debtId),
              eq(qworxShowroomDebts.showroomId, userId),
            ),
          )
          .for("update");
        if (!debt) return null;
        const remaining = Number(debt.amount) - Number(debt.paidAmount);
        if (amount > remaining) return { overpayment: remaining };
        const paidAmount = Number(debt.paidAmount) + amount;
        const [updated] = await tx
          .update(qworxShowroomDebts)
          .set({
            paidAmount: paidAmount.toFixed(2),
          })
          .where(eq(qworxShowroomDebts.id, debt.id))
          .returning();
        await tx.insert(qworxShowroomMoneyMovements).values({
          showroomId: userId,
          orderId: debt.orderId,
          kind: debt.direction === "receivable" ? "income" : "expense",
          amount: amount.toFixed(2),
          reason: `${debt.direction === "receivable" ? "تحصيل من" : "تسديد إلى"} ${debt.counterpartyName}`,
        });
        return { debt: updated };
      });
      if (!settled) {
        res.status(404).json({ error: "Showroom debt not found" });
        return;
      }
      if ("overpayment" in settled) {
        res.status(409).json({
          error: "Payment exceeds outstanding balance",
          remaining: settled.overpayment,
        });
        return;
      }
      result = { debt: settled.debt };
    } else if (String(action) === "saveShowroomInventoryItem") {
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const itemId = text(data.itemId, 36);
      const name = text(data.name, 120);
      const model = text(data.model, 120);
      const suitableFabric = text(data.suitableFabric, 120);
      const quantity = Number(data.quantity);
      const costPrice = Number(data.costPrice ?? 0);
      const salePrice = Number(data.salePrice ?? 0);
      const colors = Array.isArray(data.availableColors)
        ? [
            ...new Set(
              data.availableColors
                .filter((color): color is string => typeof color === "string")
                .map((color) => text(color, 40))
                .filter(Boolean),
            ),
          ]
        : [];
      const unit = text(data.unit, 30) || "قطعة";
      const mediaUrl =
        data.mediaUrl === null ? null : text(data.mediaUrl, 500) || null;
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (
        !name ||
        !Number.isFinite(quantity) ||
        quantity < 0 ||
        quantity > 1_000_000 ||
        !Number.isFinite(costPrice) ||
        costPrice < 0 ||
        !Number.isFinite(salePrice) ||
        salePrice < 0 ||
        colors.length > 30 ||
        (itemId && !isUuid(itemId))
      ) {
        res
          .status(400)
          .json({ error: "Valid showroom item details are required" });
        return;
      }
      const saved = await db.transaction(async (tx) => {
        const existing = itemId
          ? await tx
              .select()
              .from(qworxShowroomInventory)
              .where(
                and(
                  eq(qworxShowroomInventory.id, itemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .for("update")
          : [];
        if (itemId && !existing[0]) return null;
        const oldQuantity = Number(existing[0]?.quantity ?? 0);
        const [item] = existing[0]
          ? await tx
              .update(qworxShowroomInventory)
              .set({
                name,
                model,
                suitableFabric,
                availableColors: colors,
                quantity: quantity.toFixed(2),
                unit,
                costPrice: costPrice.toFixed(2),
                salePrice: salePrice.toFixed(2),
                mediaUrl,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(qworxShowroomInventory.id, itemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .returning()
          : await tx
              .insert(qworxShowroomInventory)
              .values({
                showroomId: userId,
                name,
                model,
                suitableFabric,
                availableColors: colors,
                quantity: quantity.toFixed(2),
                unit,
                costPrice: costPrice.toFixed(2),
                salePrice: salePrice.toFixed(2),
                mediaUrl,
              })
              .returning();
        const difference = quantity - oldQuantity;
        if (!existing[0] || difference !== 0) {
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            kind: existing[0] ? "manual_adjustment" : "initial_stock",
            quantity: Math.abs(difference || quantity).toFixed(2),
            note: existing[0]
              ? "تعديل يدوي لرصيد المعروض."
              : "إضافة صنف إلى مخزون المعرض.",
          });
        }
        return item;
      });
      if (!saved) {
        res.status(404).json({ error: "Showroom item not found" });
        return;
      }
      result = { item: saved };
    } else if (String(action) === "createShowroomOrder") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      const type = text(data.type, 20);
      const inventoryItemId = text(data.inventoryItemId, 36);
      const counterpartyId = text(data.counterpartyId, 120) || null;
      const counterpartyName = text(data.counterpartyName, 120);
      const title = text(data.title, 140);
      const quantity = Number(data.quantity);
      const totalAmount = Number(data.totalAmount);
      const paidAmount = Number(data.paidAmount ?? 0);
      const note = text(data.note, 500);
      if (
        !["purchase", "sale"].includes(type) ||
        !title ||
        !counterpartyName ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > 1_000_000 ||
        !Number.isFinite(totalAmount) ||
        totalAmount < 0 ||
        totalAmount > 1_000_000_000 ||
        !Number.isFinite(paidAmount) ||
        paidAmount < 0 ||
        paidAmount > totalAmount ||
        (inventoryItemId && !isUuid(inventoryItemId)) ||
        (type === "sale" && !inventoryItemId) ||
        (counterpartyId && counterpartyId === userId)
      ) {
        res
          .status(400)
          .json({ error: "Valid showroom order details are required" });
        return;
      }
      const created = await db.transaction(async (tx) => {
        const [item] = inventoryItemId
          ? await tx
              .select()
              .from(qworxShowroomInventory)
              .where(
                and(
                  eq(qworxShowroomInventory.id, inventoryItemId),
                  eq(qworxShowroomInventory.showroomId, userId),
                ),
              )
              .for("update")
          : [];
        if (type === "sale" && !item) return { missingItem: true as const };
        if (type === "sale" && Number(item?.quantity ?? 0) < quantity) {
          return { insufficientStock: Number(item?.quantity ?? 0) };
        }
        const [counterparty] = counterpartyId
          ? await tx
              .select({ id: qworxProfiles.id, role: qworxProfiles.role })
              .from(qworxProfiles)
              .where(eq(qworxProfiles.id, counterpartyId))
          : [];
        if (counterpartyId && !counterparty)
          return { missingCounterparty: true as const };
        const purchase = type === "purchase";
        const [order] = await tx
          .insert(qworxShowroomOrders)
          .values({
            showroomId: userId,
            type,
            status: purchase ? "preparing" : "completed",
            inventoryItemId: item?.id ?? null,
            counterpartyId,
            counterpartyName,
            title,
            quantity: quantity.toFixed(2),
            totalAmount: totalAmount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            note,
            ...(!purchase ? { receivedAt: new Date() } : {}),
          })
          .returning();
        if (!purchase && item) {
          const [updatedItem] = await tx
            .update(qworxShowroomInventory)
            .set({
              quantity: sql`${qworxShowroomInventory.quantity} - ${quantity.toFixed(2)}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(qworxShowroomInventory.id, item.id),
                eq(qworxShowroomInventory.showroomId, userId),
                gte(qworxShowroomInventory.quantity, quantity.toFixed(2)),
              ),
            )
            .returning();
          if (!updatedItem)
            throw new Error(
              "Showroom inventory changed while registering the sale",
            );
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            orderId: order.id,
            kind: "sale",
            quantity: quantity.toFixed(2),
            note: `بيع ${title} إلى ${counterpartyName}.`,
          });
        }
        if (paidAmount > 0) {
          await tx.insert(qworxShowroomMoneyMovements).values({
            showroomId: userId,
            orderId: order.id,
            kind: purchase ? "expense" : "income",
            amount: paidAmount.toFixed(2),
            reason: purchase ? `دفعة شراء: ${title}` : `مبيعات نقدية: ${title}`,
          });
        }
        const remaining = totalAmount - paidAmount;
        if (remaining > 0) {
          await tx.insert(qworxShowroomDebts).values({
            showroomId: userId,
            orderId: order.id,
            counterpartyId,
            counterpartyName,
            direction: purchase ? "payable" : "receivable",
            amount: remaining.toFixed(2),
            note:
              note ||
              (purchase ? "مبلغ متبقٍ للمورّد." : "مبلغ متبقٍ من الزبون."),
          });
        }
        if (counterparty) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: counterparty.id,
            recipientRole: counterparty.role,
            actorName: profile.name,
            kind: purchase ? "showroom_purchase_order" : "showroom_sale_order",
            title: purchase ? "طلب شراء من معرض" : "تم تسجيل بيع من معرض",
            body: `سجّل ${profile.name} ${purchase ? "طلب شراء" : "عملية بيع"}: «${title}».`,
            href: "/notifications",
          });
        }
        return { order };
      });
      if ("missingItem" in created) {
        res.status(404).json({ error: "Showroom item not found" });
        return;
      }
      if ("insufficientStock" in created) {
        res.status(409).json({
          error: "Insufficient showroom stock",
          available: created.insufficientStock,
        });
        return;
      }
      if ("missingCounterparty" in created) {
        res.status(404).json({ error: "Counterparty profile not found" });
        return;
      }
      result = { order: created.order };
    } else if (String(action) === "receiveShowroomOrder") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const orderId = text(data.orderId, 36);
      const status = text(data.status, 20);
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (!isUuid(orderId) || !["inTransit", "received"].includes(status)) {
        res
          .status(400)
          .json({ error: "A valid purchase order status is required" });
        return;
      }
      const outcome = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxShowroomOrders)
          .where(
            and(
              eq(qworxShowroomOrders.id, orderId),
              eq(qworxShowroomOrders.showroomId, userId),
              eq(qworxShowroomOrders.type, "purchase"),
            ),
          )
          .for("update");
        if (!order) return { missing: true as const };
        const allowed =
          (order.status === "preparing" &&
            ["inTransit", "received"].includes(status)) ||
          (order.status === "inTransit" && status === "received");
        if (!allowed) return { conflict: true as const };
        let itemId = order.inventoryItemId;
        if (status === "received") {
          let [item] = itemId
            ? await tx
                .select()
                .from(qworxShowroomInventory)
                .where(
                  and(
                    eq(qworxShowroomInventory.id, itemId),
                    eq(qworxShowroomInventory.showroomId, userId),
                  ),
                )
                .for("update")
            : [];
          if (item) {
            [item] = await tx
              .update(qworxShowroomInventory)
              .set({
                quantity: sql`${qworxShowroomInventory.quantity} + ${order.quantity}`,
                updatedAt: new Date(),
              })
              .where(eq(qworxShowroomInventory.id, item.id))
              .returning();
          } else {
            [item] = await tx
              .insert(qworxShowroomInventory)
              .values({
                showroomId: userId,
                name: order.title,
                model: order.title,
                quantity: order.quantity,
                unit: "قطعة",
                costPrice:
                  Number(order.quantity) > 0
                    ? (
                        Number(order.totalAmount) / Number(order.quantity)
                      ).toFixed(2)
                    : "0",
                salePrice: "0",
              })
              .returning();
            itemId = item.id;
          }
          await tx.insert(qworxShowroomInventoryMovements).values({
            showroomId: userId,
            inventoryItemId: item.id,
            orderId: order.id,
            kind: "purchase_received",
            quantity: order.quantity,
            note: `استلام شراء: ${order.title} من ${order.counterpartyName}.`,
          });
        }
        const [updated] = await tx
          .update(qworxShowroomOrders)
          .set({
            status,
            inventoryItemId: itemId,
            ...(status === "received" ? { receivedAt: new Date() } : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxShowroomOrders.id, order.id),
              eq(qworxShowroomOrders.showroomId, userId),
              eq(qworxShowroomOrders.status, order.status),
            ),
          )
          .returning();
        if (!updated) return { conflict: true as const };
        if (order.counterpartyId) {
          const [recipient] = await tx
            .select({
              id: qworxProfiles.id,
              role: qworxProfiles.role,
            })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, order.counterpartyId));
          if (recipient) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: recipient.id,
              recipientRole: recipient.role,
              actorName: profile.name,
              kind: "showroom_purchase_status",
              title:
                status === "received"
                  ? "تم تأكيد استلام الطلبية"
                  : "الطلبية في الطريق",
              body: `حدّث ${profile.name} حالة «${order.title}» إلى ${status === "received" ? "تم الاستلام" : "قيد النقل"}.`,
              href: "/notifications",
            });
          }
        }
        return { order: updated };
      });
      if ("missing" in outcome) {
        res.status(404).json({ error: "Showroom purchase order not found" });
        return;
      }
      if ("conflict" in outcome) {
        res.status(409).json({ error: "Showroom order status has changed" });
        return;
      }
      result = { order: outcome.order };
    } else if (String(action) === "settleShowroomDebt") {
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const debtId = text(data.debtId, 36);
      const amount = Number(data.amount);
      if (profile?.role !== "showroom") {
        res.status(403).json({ error: "Showroom profile required" });
        return;
      }
      if (!isUuid(debtId) || !Number.isFinite(amount) || amount <= 0) {
        res
          .status(400)
          .json({ error: "Valid debt and payment amount are required" });
        return;
      }
      const settled = await db.transaction(async (tx) => {
        const [debt] = await tx
          .select()
          .from(qworxShowroomDebts)
          .where(
            and(
              eq(qworxShowroomDebts.id, debtId),
              eq(qworxShowroomDebts.showroomId, userId),
            ),
          )
          .for("update");
        if (!debt) return null;
        const remaining = Number(debt.amount) - Number(debt.paidAmount);
        if (amount > remaining) return { overpayment: remaining };
        const paidAmount = Number(debt.paidAmount) + amount;
        const [updated] = await tx
          .update(qworxShowroomDebts)
          .set({
            paidAmount: paidAmount.toFixed(2),
          })
          .where(eq(qworxShowroomDebts.id, debt.id))
          .returning();
        await tx.insert(qworxShowroomMoneyMovements).values({
          showroomId: userId,
          orderId: debt.orderId,
          kind: debt.direction === "receivable" ? "income" : "expense",
          amount: amount.toFixed(2),
          reason: `${debt.direction === "receivable" ? "تحصيل من" : "تسديد إلى"} ${debt.counterpartyName}`,
        });
        return { debt: updated };
      });
      if (!settled) {
        res.status(404).json({ error: "Showroom debt not found" });
        return;
      }
      if ("overpayment" in settled) {
        res.status(409).json({
          error: "Payment exceeds outstanding balance",
          remaining: settled.overpayment,
        });
        return;
      }
      result = { debt: settled.debt };
    } else if (action === "createWorkshop") {
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (!profile || !["workshopOwner", "sewing"].includes(profile.role)) {
        res.status(403).json({ error: "Workshop profile required" });
        return;
      }
      const name = text(data.name, 120) || profile.name;
      const [created] = await db
        .insert(qworxWorkshops)
        .values({
          ownerId: userId,
          name,
          publicCode: `WRK-${randomBytes(5).toString("hex").toUpperCase()}`,
        })
        .onConflictDoUpdate({
          target: qworxWorkshops.ownerId,
          set: { name },
        })
        .returning();
      const workshop =
        profile.role === "sewing"
          ? ((await sewingWorkshopForOwner(userId)) ?? created)
          : ((await workshopForOwner(userId)) ?? created);
      result = { workshop };
    } else if (action === "clearSupplierDemoData") {
      if (process.env.NODE_ENV !== "development") {
        res
          .status(404)
          .json({ error: "Demo cleanup is only available in development" });
        return;
      }
      const cleared = await clearSupplierDemoData(userId);
      if (cleared.kind === "supplier_missing") {
        res.status(403).json({ error: "Supplier profile required" });
        return;
      }
      if (cleared.kind === "reserved_code_conflict") {
        res
          .status(409)
          .json({ error: "Reserved demo workshop code is already in use" });
        return;
      }
      result = {
        cleared: true,
        removedInvoices: cleared.removedInvoices,
        removedFixtureOffers: cleared.removedFixtureOffers,
      };
    } else if (action === "runSupplierWorkshopDemo") {
      if (process.env.NODE_ENV !== "development") {
        res
          .status(404)
          .json({ error: "Demo workflow is only available in development" });
        return;
      }
      const [supplier] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (supplier?.role !== "supplier") {
        res.status(403).json({ error: "Supplier profile required" });
        return;
      }
      const prepared = await prepareSupplierDemo(userId);
      const invoiceNumber = `DEMO-${createHash("sha256").update(userId).digest("hex").slice(0, 10).toUpperCase()}`;
      const dueDate = new Date();
      dueDate.setUTCDate(dueDate.getUTCDate() + 7);
      const invoiceResult = await createLinkedSupplierInvoice({
        supplierId: userId,
        workshopId: prepared.workshop.id,
        invoiceNumber,
        idempotencyKey: stableUuid(`qworx-supplier-demo:${userId}`),
        description: "فاتورة اختبار ربط المخزون والديون",
        paymentMode: "credit",
        dueDate: dueDate.toISOString().slice(0, 10),
        lines: prepared.offers.map((offer, index) => ({
          offerId: offer.id,
          quantity: demoMaterials[index]!.deliveryQuantity,
        })),
      });
      if (
        invoiceResult.kind === "duplicate" &&
        invoiceResult.invoice.status === "cancelled"
      ) {
        res
          .status(409)
          .json({ error: "Clear the demo data before running the test again" });
        return;
      }
      if (
        invoiceResult.kind !== "created" &&
        invoiceResult.kind !== "duplicate"
      ) {
        res
          .status(409)
          .json({ error: "Could not complete the demo supply invoice" });
        return;
      }
      const supplierStock = await db
        .select({
          name: qworxSupplierOffers.materialName,
          quantity: qworxSupplierOffers.quantity,
        })
        .from(qworxSupplierOffers)
        .where(
          inArray(
            qworxSupplierOffers.id,
            prepared.offers.map((offer) => offer.id),
          ),
        );
      const workshopStock = await db
        .select({
          name: qworxInventoryItems.name,
          quantity: qworxInventoryItems.quantity,
        })
        .from(qworxInventoryItems)
        .where(
          and(
            eq(qworxInventoryItems.workshopId, prepared.workshop.id),
            inArray(
              qworxInventoryItems.name,
              demoMaterials.map((material) => material.name),
            ),
          ),
        );
      const [debt] = await db
        .select({ amount: qworxSupplierDebts.amount })
        .from(qworxSupplierDebts)
        .where(eq(qworxSupplierDebts.invoiceId, invoiceResult.invoice.id));
      const [workshopDebt] = await db
        .select({ amount: qworxWorkshopDebts.amount })
        .from(qworxWorkshopDebts)
        .where(eq(qworxWorkshopDebts.invoiceId, invoiceResult.invoice.id));
      result = {
        workshop: {
          id: prepared.workshop.id,
          name: prepared.workshop.name,
          publicCode: prepared.workshop.publicCode,
        },
        invoice: invoiceResult.invoice,
        supplierStock,
        workshopStock,
        debtAmount: debt?.amount ?? "0.00",
        workshopDebtAmount: workshopDebt?.amount ?? "0.00",
        transferLines: demoMaterials.map((material) => ({
          name: material.name,
          unit: material.unit,
          quantity: material.deliveryQuantity,
        })),
      };
    } else if (action === "previewSupplierWorkshop") {
      const [supplier] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (supplier?.role !== "supplier") {
        res.status(403).json({ error: "Supplier profile required" });
        return;
      }
      const workshopCode = normalizeWorkshopCode(data.workshopCode);
      if (!validWorkshopCode(workshopCode)) {
        res.status(400).json({ error: "Valid workshop code required" });
        return;
      }
      const [workshop] = await db
        .select({
          id: qworxWorkshops.id,
          name: qworxWorkshops.name,
          publicCode: qworxWorkshops.publicCode,
          city: qworxProfiles.city,
        })
        .from(qworxWorkshops)
        .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxWorkshops.ownerId))
        .where(
          and(
            eq(qworxWorkshops.publicCode, workshopCode),
            eq(qworxProfiles.role, "workshopOwner"),
          ),
        );
      if (!workshop) {
        res.status(404).json({ error: "Workshop code not found" });
        return;
      }
      const [existing] = await db
        .select({ id: qworxWorkshopSuppliers.id })
        .from(qworxWorkshopSuppliers)
        .where(
          and(
            eq(qworxWorkshopSuppliers.workshopId, workshop.id),
            eq(qworxWorkshopSuppliers.supplierId, userId),
          ),
        );
      result = { workshop, linked: Boolean(existing) };
    } else if (action === "linkSupplierWorkshop") {
      const [supplier] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (supplier?.role !== "supplier") {
        res.status(403).json({ error: "Supplier profile required" });
        return;
      }
      const workshopCode = normalizeWorkshopCode(data.workshopCode);
      if (!validWorkshopCode(workshopCode)) {
        res.status(400).json({ error: "Valid workshop code required" });
        return;
      }
      const linked = await db.transaction(async (tx) => {
        const [workshop] = await tx
          .select({
            id: qworxWorkshops.id,
            name: qworxWorkshops.name,
            publicCode: qworxWorkshops.publicCode,
            city: qworxProfiles.city,
            ownerId: qworxWorkshops.ownerId,
          })
          .from(qworxWorkshops)
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(
            and(
              eq(qworxWorkshops.publicCode, workshopCode),
              eq(qworxProfiles.role, "workshopOwner"),
            ),
          )
          .for("update");
        if (!workshop) return null;
        const [relation] = await tx
          .insert(qworxWorkshopSuppliers)
          .values({
            workshopId: workshop.id,
            supplierId: userId,
          })
          .onConflictDoNothing()
          .returning();
        if (relation) {
          const [profile] = await tx
            .select({
              storeName: qworxProfiles.storeName,
              name: qworxProfiles.name,
            })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, userId));
          await tx.insert(qworxNotifications).values({
            recipientUserId: workshop.ownerId,
            recipientRole: "workshopOwner",
            actorName: profile?.storeName || profile?.name || "مورد",
            kind: "supplier_link",
            title: "ارتبط مورد جديد بورشتك",
            body: `${profile?.storeName || profile?.name || "المورد"} أصبح متاحاً للمعاملات والفواتير.`,
            href: "/management/inventory",
          });
        }
        return { workshop, alreadyLinked: !relation };
      });
      if (!linked) {
        res.status(404).json({ error: "Workshop code not found" });
        return;
      }
      result = linked;
    } else if (action === "createInvite") {
      const [ownerProfile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const workshop =
        ownerProfile?.role === "sewing"
          ? await sewingWorkshopForOwner(userId)
          : await workshopForOwner(userId);
      if (!workshop) {
        res.status(400).json({ error: "Create a workshop first" });
        return;
      }
      const token = randomBytes(18).toString("base64url");
      const workerId = text(data.workerId, 100) || null;
      const roleInput = Array.isArray(data.sewingRoles) ? data.sewingRoles : [];
      const workshopRoleInput = Array.isArray(data.workshopRoles)
        ? data.workshopRoles
        : [];
      const sewingRoles =
        ownerProfile?.role === "sewing"
          ? [
              ...new Set(
                roleInput.filter(
                  (role): role is string =>
                    typeof role === "string" &&
                    ["cutting", "padding", "sewing"].includes(role),
                ),
              ),
            ]
          : [];
      if (
        ownerProfile?.role === "sewing" &&
        (sewingRoles.length === 0 || roleInput.length !== sewingRoles.length)
      ) {
        res
          .status(400)
          .json({ error: "Choose at least one valid sewing role" });
        return;
      }
      const [settings] =
        ownerProfile?.role === "workshopOwner"
          ? await db
              .select()
              .from(qworxWorkshopSettings)
              .where(eq(qworxWorkshopSettings.workshopId, workshop.id))
          : [];
      const activeWorkshopStageKeys = new Set(
        getWorkshopStages(settings, true)
          .filter((stage) => stage.active)
          .map((stage) => stage.key),
      );
      const workshopRoles =
        ownerProfile?.role === "workshopOwner"
          ? [
              ...new Set(
                workshopRoleInput.filter(
                  (role): role is string =>
                    typeof role === "string" &&
                    activeWorkshopStageKeys.has(role),
                ),
              ),
            ]
          : [];
      if (
        ownerProfile?.role === "workshopOwner" &&
        workshopRoles.length !== workshopRoleInput.length
      ) {
        res.status(400).json({ error: "Choose valid active workshop stages" });
        return;
      }
      const [worker] = workerId
        ? await db
            .select()
            .from(qworxProfiles)
            .where(
              and(
                eq(qworxProfiles.id, workerId),
                eq(qworxProfiles.role, "worker"),
              ),
            )
        : [];
      if (workerId && !worker) {
        res.status(404).json({ error: "Worker not found" });
        return;
      }
      const [invite] = await db
        .insert(qworxInvites)
        .values({
          token,
          workshopId: workshop.id,
          workerId,
          workshopRoles,
          sewingRoles,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        })
        .returning();
      if (worker) {
        await db.insert(qworxNotifications).values({
          recipientUserId: worker.id,
          recipientRole: "worker",
          actorName: workshop.name,
          kind: "workshop_invite",
          title: "دعوة جديدة للانضمام",
          body: `دعتك ورشة ${workshop.name} للانضمام إلى فريقها.`,
          href: `/artisan/join?token=${invite.token}`,
        });
      }
      result = { token: invite.token, expiresAt: invite.expiresAt, workshop };
    } else if (action === "joinWorkshop") {
      const token = text(data.token, 100);
      const name = text(data.name, 100);
      if (!token || !name) {
        res
          .status(400)
          .json({ error: "Join code and worker name are required" });
        return;
      }
      const [existingProfile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (!existingProfile || existingProfile.role !== "worker") {
        res
          .status(403)
          .json({ error: "A worker profile is required to join a workshop" });
        return;
      }
      const joined = await db.transaction(async (tx) => {
        const [currentProfile] = await tx
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId));
        if (!currentProfile || currentProfile.role !== "worker") return null;
        const [invite] = await tx
          .select()
          .from(qworxInvites)
          .where(eq(qworxInvites.token, token));
        if (
          !invite ||
          invite.expiresAt < new Date() ||
          (invite.usedBy && invite.usedBy !== userId) ||
          (invite.workerId && invite.workerId !== userId)
        )
          return null;
        const [membership] = await tx
          .insert(qworxMemberships)
          .values({
            workshopId: invite.workshopId,
            workerId: userId,
            workshopRoles: invite.workshopRoles ?? [],
            sewingRoles: invite.sewingRoles ?? [],
          })
          .onConflictDoNothing()
          .returning({ workerId: qworxMemberships.workerId });
        await tx
          .update(qworxInvites)
          .set({ usedBy: userId })
          .where(eq(qworxInvites.token, token));
        const [workshop] = await tx
          .select({
            id: qworxWorkshops.id,
            ownerId: qworxWorkshops.ownerId,
            name: qworxWorkshops.name,
            ownerRole: qworxProfiles.role,
          })
          .from(qworxWorkshops)
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(eq(qworxWorkshops.id, invite.workshopId));
        return workshop ? { ...workshop, newlyJoined: !!membership } : null;
      });
      if (!joined) {
        res
          .status(404)
          .json({ error: "Invite is invalid, expired, or already used" });
        return;
      }
      if (joined.newlyJoined) {
        await db.insert(qworxNotifications).values([
          {
            recipientUserId: userId,
            recipientRole: "worker",
            actorName: joined.name,
            kind: "worker_joined",
            title: "تم ربط حسابك بالورشة",
            body: `تم ربط حسابك بنجاح بورشة ${joined.name}.`,
            href: "/artisan/connections",
          },
          {
            recipientUserId: joined.ownerId,
            recipientRole: joined.ownerRole,
            actorName: name,
            kind: "worker_joined",
            title:
              joined.ownerRole === "sewing"
                ? "انضم عامل إلى ورشة الخياطة"
                : "انضم حرفي جديد",
            body: `${name} انضم إلى فريق ورشتك عبر رمز الربط.`,
            href:
              joined.ownerRole === "sewing" ? "/sewing" : "/management/workers",
          },
        ]);
      }
      result = { workshop: joined };
    } else if (action === "setWorkshopWorkerRoles") {
      const workshop = await workshopForOwner(userId);
      const workerId = text(data.workerId, 120);
      const requestedRoles = Array.isArray(data.workshopRoles)
        ? data.workshopRoles
        : [];
      const [settings] = workshop
        ? await db
            .select()
            .from(qworxWorkshopSettings)
            .where(eq(qworxWorkshopSettings.workshopId, workshop.id))
        : [];
      const activeStageKeys = new Set(
        getWorkshopStages(settings, true)
          .filter((stage) => stage.active)
          .map((stage) => stage.key),
      );
      const workshopRoles = [
        ...new Set(
          requestedRoles.filter(
            (role): role is string =>
              typeof role === "string" && activeStageKeys.has(role),
          ),
        ),
      ];
      if (
        !workshop ||
        !workerId ||
        requestedRoles.length !== workshopRoles.length
      ) {
        res.status(400).json({ error: "Choose valid active workshop stages" });
        return;
      }
      const [membership] = await db
        .update(qworxMemberships)
        .set({ workshopRoles })
        .where(
          and(
            eq(qworxMemberships.workshopId, workshop.id),
            eq(qworxMemberships.workerId, workerId),
          ),
        )
        .returning();
      if (!membership) {
        res.status(404).json({ error: "Worker is not linked to this workshop" });
        return;
      }
      result = { workerId, workshopRoles };
    } else if (action === "apply") {
      const opportunityId = text(data.opportunityId, 120);
      const applicantName = text(data.applicantName, 100);
      const specialty = text(data.specialty, 50);
      const message = text(data.message, 1000);
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (
        !opportunityId ||
        !applicantName ||
        !specialty ||
        !message ||
        profile?.role !== "worker"
      ) {
        res.status(400).json({
          error:
            "Worker profile, opportunity, name, specialty, and message are required",
        });
        return;
      }
      const [inserted] = await db
        .insert(qworxApplications)
        .values({
          opportunityId,
          workerId: userId,
          applicantName,
          specialty,
          message,
        })
        .onConflictDoNothing()
        .returning();
      const [application] = inserted
        ? [inserted]
        : await db
            .select()
            .from(qworxApplications)
            .where(
              and(
                eq(qworxApplications.workerId, userId),
                eq(qworxApplications.opportunityId, opportunityId),
              ),
            );
      if (inserted) {
        const owners = await db
          .selectDistinct({
            id: qworxWorkshops.ownerId,
            name: qworxProfiles.name,
          })
          .from(qworxWorkshops)
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxWorkshops.ownerId),
          )
          .where(eq(qworxProfiles.role, "workshopOwner"));
        if (owners.length) {
          await db.insert(qworxNotifications).values(
            owners.map((owner) => ({
              recipientUserId: owner.id,
              recipientRole: "workshopOwner",
              actorName: applicantName,
              kind: "new_application",
              title: "تقديم حرفي جديد",
              body: `قدّم ${applicantName} عبر سوق العمل: ${specialty}.`,
              href: "/management/workers",
            })),
          );
        }
      }
      result = { application };
    } else if (action === "saveSewingModel") {
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const workshop =
        profile?.role === "sewing"
          ? await sewingWorkshopForOwner(userId)
          : undefined;
      if (!workshop) {
        res.status(403).json({ error: "Sewing workshop access required" });
        return;
      }
      const modelId = text(data.modelId, 36);
      const name = text(data.name, 120);
      const shape = text(data.shape, 80);
      const dimensions = text(data.dimensions, 2000);
      const fabricLengthMeters = Number(data.fabricLengthMeters ?? 0);
      const requiresPadding = data.requiresPadding === true;
      if (
        !name ||
        !Number.isFinite(fabricLengthMeters) ||
        fabricLengthMeters < 0 ||
        fabricLengthMeters > 100_000 ||
        (modelId && !isUuid(modelId))
      ) {
        res
          .status(400)
          .json({ error: "Valid sewing model details are required" });
        return;
      }
      if (modelId) {
        const [updated] = await db
          .update(qworxSewingModels)
          .set({
            name,
            shape,
            dimensions,
            fabricLengthMeters: fabricLengthMeters.toFixed(2),
            requiresPadding,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingModels.id, modelId),
              eq(qworxSewingModels.workshopId, workshop.id),
            ),
          )
          .returning();
        if (!updated) {
          res.status(404).json({ error: "Sewing model not found" });
          return;
        }
        result = { model: updated };
      } else {
        const [created] = await db
          .insert(qworxSewingModels)
          .values({
            workshopId: workshop.id,
            name,
            shape,
            dimensions,
            fabricLengthMeters: fabricLengthMeters.toFixed(2),
            requiresPadding,
          })
          .returning();
        result = { model: created };
      }
    } else if (action === "deleteSewingModel") {
      const workshop = await sewingWorkshopForOwner(userId);
      const modelId = text(data.modelId, 36);
      if (!workshop || !isUuid(modelId)) {
        res.status(400).json({ error: "Valid sewing model required" });
        return;
      }
      const [deleted] = await db
        .delete(qworxSewingModels)
        .where(
          and(
            eq(qworxSewingModels.id, modelId),
            eq(qworxSewingModels.workshopId, workshop.id),
          ),
        )
        .returning({ id: qworxSewingModels.id });
      if (!deleted) {
        res.status(404).json({ error: "Sewing model not found" });
        return;
      }
      result = { id: deleted.id };
    } else if (action === "linkSewingWorkshop") {
      const sewingWorkshop = await sewingWorkshopForOwner(userId);
      const code = normalizeWorkshopCode(data.publicCode);
      if (!sewingWorkshop || !code) {
        res.status(400).json({ error: "A valid workshop code is required" });
        return;
      }
      const [partner] = await db
        .select({
          id: qworxWorkshops.id,
          ownerId: qworxWorkshops.ownerId,
          name: qworxWorkshops.name,
          publicCode: qworxWorkshops.publicCode,
        })
        .from(qworxWorkshops)
        .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxWorkshops.ownerId))
        .where(
          and(
            eq(qworxWorkshops.publicCode, code),
            eq(qworxProfiles.role, "workshopOwner"),
          ),
        );
      if (!partner || partner.id === sewingWorkshop.id) {
        res.status(404).json({ error: "Upholstery workshop not found" });
        return;
      }
      const [created] = await db
        .insert(qworxWorkshopPartners)
        .values({
          sewingWorkshopId: sewingWorkshop.id,
          partnerWorkshopId: partner.id,
        })
        .onConflictDoNothing()
        .returning();
      result = { partner, linked: Boolean(created) };
    } else if (action === "createSewingOrder") {
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (!profile || !["sewing", "workshopOwner"].includes(profile.role)) {
        res.status(403).json({ error: "Workshop access required" });
        return;
      }
      const ownWorkshop =
        profile.role === "sewing"
          ? await sewingWorkshopForOwner(userId)
          : await workshopForOwner(userId);
      const sewingWorkshopIdInput = text(data.sewingWorkshopId, 36);
      let sewingWorkshopId =
        profile.role === "sewing"
          ? (ownWorkshop?.id ?? "")
          : sewingWorkshopIdInput;
      let partnerWorkshopId =
        profile.role === "sewing"
          ? text(data.partnerWorkshopId, 36) || null
          : (ownWorkshop?.id ?? null);
      if (
        !ownWorkshop ||
        !sewingWorkshopId ||
        (profile.role === "workshopOwner" && !isUuid(sewingWorkshopId))
      ) {
        res.status(403).json({ error: "A linked sewing workshop is required" });
        return;
      }
      const [link] = partnerWorkshopId
        ? await db
            .select()
            .from(qworxWorkshopPartners)
            .where(
              and(
                eq(qworxWorkshopPartners.sewingWorkshopId, sewingWorkshopId),
                eq(
                  qworxWorkshopPartners.partnerWorkshopId,
                  profile.role === "sewing"
                    ? partnerWorkshopId
                    : ownWorkshop.id,
                ),
              ),
            )
        : [];
      if (
        (profile.role === "workshopOwner" && !link) ||
        (profile.role === "sewing" && partnerWorkshopId && !link)
      ) {
        res.status(403).json({ error: "The workshops are not linked" });
        return;
      }
      const requestedTitle = text(data.title, 140);
      const requestedModelName = text(data.modelName, 120);
      const modelId = text(data.modelId, 36);
      const orderInput = normalizeSewingOrderInput({
        title: requestedTitle,
        modelName: requestedModelName,
        quantity: data.quantity,
      });
      const notes = text(data.notes, 500);
      const deliveryDate =
        data.deliveryDate === null || data.deliveryDate === ""
          ? null
          : data.deliveryDate;
      if (
        !orderInput ||
        (modelId && !isUuid(modelId)) ||
        (deliveryDate !== null && !isDateOnly(deliveryDate))
      ) {
        res
          .status(400)
          .json({ error: "Valid sewing order details are required" });
        return;
      }
      const [model] = modelId
        ? await db
            .select()
            .from(qworxSewingModels)
            .where(
              and(
                eq(qworxSewingModels.id, modelId),
                eq(qworxSewingModels.workshopId, sewingWorkshopId),
              ),
            )
        : [];
      if (modelId && !model) {
        res.status(400).json({
          error: "Selected model is not part of the linked sewing workshop",
        });
        return;
      }
      const resolvedOrder = normalizeSewingOrderInput({
        title: requestedTitle,
        modelName: requestedModelName,
        selectedModelName: model?.name,
        quantity: orderInput.quantity,
      });
      if (!resolvedOrder) {
        res.status(400).json({ error: "Valid sewing order details are required" });
        return;
      }
      const { title, modelName, quantity } = resolvedOrder;
      const shape = text(data.shape, 80) || model?.shape || "";
      const dimensions = text(data.dimensions, 120) || model?.dimensions || "";
      const requiresPadding =
        data.requiresPadding === undefined
          ? (model?.requiresPadding ?? false)
          : data.requiresPadding === true;
      const fabricLengthMeters =
        data.fabricLengthMeters === undefined
          ? Number(model?.fabricLengthMeters ?? 0) * quantity
          : Number(data.fabricLengthMeters);
      if (
        !Number.isFinite(fabricLengthMeters) ||
        fabricLengthMeters < 0 ||
        fabricLengthMeters > 1_000_000
      ) {
        res.status(400).json({ error: "Valid fabric length is required" });
        return;
      }
      const initialStatus =
        profile.role === "workshopOwner"
          ? "awaitingAcceptance"
          : fabricLengthMeters > 0
            ? "awaitingFabric"
            : "available";
      const [order] = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(qworxSewingOrders)
          .values({
            workshopId: sewingWorkshopId,
            partnerWorkshopId,
            modelId: model?.id ?? null,
            title,
            modelName,
            shape,
            dimensions,
            quantity: quantity.toFixed(2),
            fabricLengthMeters: fabricLengthMeters.toFixed(2),
            requiresPadding,
            notes,
            deliveryDate,
            status: initialStatus,
          })
          .returning();
        await tx.insert(qworxSewingOrderSteps).values({
          orderId: created.id,
          workshopId: sewingWorkshopId,
          stage: "cutting",
          status: initialStatus === "available" ? "available" : "waiting",
        });
        const [sewingOwner] = await tx
          .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.id, sewingWorkshopId));
        const cutters = await tx
          .select({
            workerId: qworxMemberships.workerId,
            role: qworxProfiles.role,
          })
          .from(qworxMemberships)
          .innerJoin(
            qworxProfiles,
            eq(qworxProfiles.id, qworxMemberships.workerId),
          )
          .where(eq(qworxMemberships.workshopId, sewingWorkshopId));
        const recipientIds = cutters
          .filter((member) => member.role === "worker")
          .map((member) => member.workerId);
        const memberRoles = await tx
          .select({
            workerId: qworxMemberships.workerId,
            sewingRoles: qworxMemberships.sewingRoles,
          })
          .from(qworxMemberships)
          .where(eq(qworxMemberships.workshopId, sewingWorkshopId));
        const cuttersWithRole = recipientIds.filter((id) =>
          (
            memberRoles.find((member) => member.workerId === id)?.sewingRoles ??
            []
          ).includes("cutting"),
        );
        if (initialStatus === "available" && cuttersWithRole.length) {
          await tx.insert(qworxNotifications).values(
            cuttersWithRole.map((recipientUserId) => ({
              recipientUserId,
              recipientRole: "worker",
              actorName:
                profile.role === "sewing" ? profile.name : ownWorkshop.name,
              kind: "sewing_order",
              title: "طلب تفصيل متاح",
              body: `${modelName} · ${shape} · ${quantity} قطعة`,
              href: "/workshop-market",
            })),
          );
        }
        if (profile.role === "sewing" && initialStatus === "awaitingFabric") {
          const trustedReceivers = await tx
            .select({
              workerId: qworxMemberships.workerId,
            })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, sewingWorkshopId),
                eq(qworxMemberships.canConfirmSewingReceipt, true),
                eq(qworxProfiles.role, "worker"),
              ),
            );
          if (trustedReceivers.length) {
            await tx.insert(qworxNotifications).values(
              trustedReceivers.map(({ workerId }) => ({
                recipientUserId: workerId,
                recipientRole: "worker",
                actorName: profile.name,
                kind: "sewing_receipt_needed",
                title: "تأكيد استلام قماش",
                body: `بانتظار تأكيد استلام القماش للطلب «${title}».`,
                href: "/workshop-market",
              })),
            );
          }
        }
        if (profile.role === "workshopOwner" && sewingOwner) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: sewingOwner.id,
            recipientRole: "sewing",
            actorName: ownWorkshop.name,
            kind: "sewing_order",
            title: "طلب خياطة جديد",
            body: `${modelName} · ${quantity} قطعة`,
            href: "/sewing",
          });
          await tx.insert(qworxNotifications).values({
            recipientUserId: userId,
            recipientRole: "workshopOwner",
            actorName: profile.name,
            kind: "sewing_order_sent",
            title: "تم إرسال طلب الخياطة",
            body: `أُرسل طلب «${modelName}» إلى ${sewingOwner.name}.`,
            href: "/management/orders",
          });
        } else if (profile.role === "sewing" && partnerWorkshopId) {
          const [partnerOwner] = await tx
            .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, partnerWorkshopId));
          if (partnerOwner) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: partnerOwner.id,
              recipientRole: "workshopOwner",
              actorName: sewingOwner?.name ?? profile.name,
              kind: "sewing_order_opened",
              title: "تسجلت طلبية لدى ورشة الخياطة",
              body: `${modelName} · ${quantity} قطعة`,
              href: "/sewing",
            });
          }
        }
        return [created];
      });
      result = { order };
    } else if (action === "acceptSewingOrder") {
      const orderId = text(data.orderId, 36);
      const sewingWorkshop = await sewingWorkshopForOwner(userId);
      if (!sewingWorkshop || !isUuid(orderId)) {
        res.status(403).json({ error: "Sewing workshop access required" });
        return;
      }
      const acceptance = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxSewingOrders)
          .where(eq(qworxSewingOrders.id, orderId))
          .for("update");
        if (
          !order ||
          order.workshopId !== sewingWorkshop.id ||
          order.status !== "awaitingAcceptance"
        ) {
          return null;
        }
        const fabricReady =
          Boolean(order.receivedAt) || Number(order.fabricLengthMeters) <= 0;
        const nextStatus = fabricReady ? "available" : "awaitingFabric";
        const [updated] = await tx
          .update(qworxSewingOrders)
          .set({
            status: nextStatus,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingOrders.id, order.id),
              eq(qworxSewingOrders.status, "awaitingAcceptance"),
            ),
          )
          .returning();
        if (!updated) return null;
        if (fabricReady) {
          await tx
            .insert(qworxSewingOrderSteps)
            .values({
              orderId: order.id,
              workshopId: order.workshopId,
              stage: order.currentStage,
              status: "available",
            })
            .onConflictDoUpdate({
              target: [
                qworxSewingOrderSteps.orderId,
                qworxSewingOrderSteps.stage,
              ],
              set: { status: "available" },
            });
        }
        if (order.partnerWorkshopId) {
          const [partner] = await tx
            .select({ ownerId: qworxWorkshops.ownerId })
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, order.partnerWorkshopId));
          if (partner) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: partner.ownerId,
              recipientRole: "workshopOwner",
              actorName: sewingWorkshop.name,
              kind: "sewing_order_accepted",
              title: "وافقت ورشة الخياطة على الطلب",
              body: fabricReady
                ? `طلب «${order.title}» مقبول وبدأت مرحلة التفصيل.`
                : `طلب «${order.title}» مقبول، ويبدأ التفصيل بعد تأكيد استلام القماش.`,
              href: "/management/orders",
            });
          }
        }
        if (fabricReady) {
          const cutters = await tx
            .select({
              workerId: qworxMemberships.workerId,
              sewingRoles: qworxMemberships.sewingRoles,
            })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, order.workshopId),
                eq(qworxProfiles.role, "worker"),
              ),
            );
          const recipients = cutters
            .filter((member) =>
              (member.sewingRoles ?? []).includes(order.currentStage),
            )
            .map((member) => member.workerId);
          if (recipients.length) {
            await tx.insert(qworxNotifications).values(
              recipients.map((recipientUserId) => ({
                recipientUserId,
                recipientRole: "worker",
                actorName: sewingWorkshop.name,
                kind: "sewing_stage_available",
                title: "مرحلة تفصيل متاحة",
                body: `${order.title} · القماش جاهز للتفصيل.`,
                href: "/workshop-market",
              })),
            );
          }
        } else {
          const trustedReceivers = await tx
            .select({
              workerId: qworxMemberships.workerId,
            })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, order.workshopId),
                eq(qworxMemberships.canConfirmSewingReceipt, true),
                eq(qworxProfiles.role, "worker"),
              ),
            );
          if (trustedReceivers.length) {
            await tx.insert(qworxNotifications).values(
              trustedReceivers.map(({ workerId }) => ({
                recipientUserId: workerId,
                recipientRole: "worker",
                actorName: sewingWorkshop.name,
                kind: "sewing_receipt_needed",
                title: "تأكيد استلام قماش",
                body: `طلب «${order.title}» مقبول وبانتظار تأكيد الاستلام.`,
                href: "/workshop-market",
              })),
            );
          }
        }
        return updated;
      });
      if (!acceptance) {
        res.status(409).json({ error: "Order is not awaiting acceptance" });
        return;
      }
      result = { order: acceptance };
    } else if (action === "claimSewingStage") {
      const orderId = text(data.orderId, 36);
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "worker" || !isUuid(orderId)) {
        res
          .status(403)
          .json({ error: "Worker account and valid order required" });
        return;
      }
      const claimResult = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxSewingOrders)
          .where(eq(qworxSewingOrders.id, orderId))
          .for("update");
        if (!order || order.status !== "available") return null;
        const [membership] = await tx
          .select()
          .from(qworxMemberships)
          .where(
            and(
              eq(qworxMemberships.workshopId, order.workshopId),
              eq(qworxMemberships.workerId, userId),
            ),
          );
        if (!membership?.sewingRoles?.includes(order.currentStage)) return null;
        const [updated] = await tx
          .update(qworxSewingOrders)
          .set({
            status: "reserved",
            workerId: userId,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingOrders.id, order.id),
              eq(qworxSewingOrders.status, "available"),
            ),
          )
          .returning();
        if (!updated) return null;
        const [step] = await tx
          .insert(qworxSewingOrderSteps)
          .values({
            orderId: order.id,
            workshopId: order.workshopId,
            stage: order.currentStage,
            workerId: userId,
            status: "reserved",
          })
          .onConflictDoUpdate({
            target: [
              qworxSewingOrderSteps.orderId,
              qworxSewingOrderSteps.stage,
            ],
            set: { workerId: userId, status: "reserved" },
          })
          .returning();
        const [owner] = await tx
          .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.id, order.workshopId));
        if (owner) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: owner.id,
            recipientRole: "sewing",
            actorName: profile.name,
            kind: "sewing_stage_reserved",
            title: "حجز مرحلة إنتاج",
            body: `${profile.name} حجز مرحلة ${order.currentStage} للطلب «${order.title}».`,
            href: "/sewing",
          });
        }
        return { order: updated, step };
      });
      if (!claimResult) {
        res
          .status(409)
          .json({ error: "Order unavailable or sewing role not assigned" });
        return;
      }
      result = claimResult;
    } else if (action === "completeSewingStage") {
      const orderId = text(data.orderId, 36);
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "worker" || !isUuid(orderId)) {
        res
          .status(403)
          .json({ error: "Worker account and valid order required" });
        return;
      }
      const completed = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxSewingOrders)
          .where(eq(qworxSewingOrders.id, orderId))
          .for("update");
        if (!order || order.status !== "reserved" || order.workerId !== userId)
          return null;
        const [membership] = await tx
          .select({ workshopId: qworxMemberships.workshopId })
          .from(qworxMemberships)
          .where(
            and(
              eq(qworxMemberships.workshopId, order.workshopId),
              eq(qworxMemberships.workerId, userId),
            ),
          );
        if (!membership) return null;
        const [step] = await tx
          .update(qworxSewingOrderSteps)
          .set({
            status: "completed",
            completedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingOrderSteps.orderId, order.id),
              eq(qworxSewingOrderSteps.stage, order.currentStage),
              eq(qworxSewingOrderSteps.workerId, userId),
              eq(qworxSewingOrderSteps.status, "reserved"),
            ),
          )
          .returning();
        if (!step) return null;
        await tx.insert(qworxSewingWeeklyEntries).values({
          workshopId: order.workshopId,
          orderId: order.id,
          workerId: userId,
          stage: order.currentStage,
          quantity: order.quantity,
          workDate: currentAlgiersDate(),
        });
        const nextStage =
          order.currentStage === "cutting"
            ? order.requiresPadding
              ? "padding"
              : "sewing"
            : order.currentStage === "padding"
              ? "sewing"
              : null;
        const isComplete = nextStage === null;
        const [updated] = await tx
          .update(qworxSewingOrders)
          .set({
            currentStage: nextStage ?? "completed",
            status: isComplete ? "completed" : "available",
            workerId: null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingOrders.id, order.id),
              eq(qworxSewingOrders.status, "reserved"),
              eq(qworxSewingOrders.workerId, userId),
            ),
          )
          .returning();
        if (!updated) return null;
        const [owner] = await tx
          .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.id, order.workshopId));
        if (owner) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: owner.id,
            recipientRole: "sewing",
            actorName: profile.name,
            kind: isComplete ? "sewing_order_ready" : "sewing_stage_completed",
            title: isComplete ? "اكتملت خياطة الطلبية" : "اكتملت مرحلة إنتاج",
            body: isComplete
              ? `الطلب «${order.title}» جاهز للاستلام.`
              : `${profile.name} أنهى مرحلة ${order.currentStage} للطلب «${order.title}».`,
            href: "/sewing",
          });
        }
        if (isComplete && order.partnerWorkshopId) {
          const [partner] = await tx
            .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, order.partnerWorkshopId));
          if (partner) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: partner.id,
              recipientRole: "workshopOwner",
              actorName: owner?.name ?? "ورشة الخياطة",
              kind: "sewing_order_ready",
              title: "طلبية الخياطة جاهزة",
              body: `الطلب «${order.title}» جاهز للاستلام.`,
              href: "/management/orders",
            });
          }
        }
        if (nextStage) {
          const recipients = await tx
            .select({
              workerId: qworxMemberships.workerId,
              sewingRoles: qworxMemberships.sewingRoles,
            })
            .from(qworxMemberships)
            .where(eq(qworxMemberships.workshopId, order.workshopId));
          const eligible = recipients
            .filter((member) => (member.sewingRoles ?? []).includes(nextStage))
            .map((member) => member.workerId);
          await tx.insert(qworxSewingOrderSteps).values({
            orderId: order.id,
            workshopId: order.workshopId,
            stage: nextStage,
            status: "available",
          });
          if (eligible.length) {
            await tx.insert(qworxNotifications).values(
              eligible.map((recipientUserId) => ({
                recipientUserId,
                recipientRole: "worker",
                actorName: owner?.name ?? "ورشة الخياطة",
                kind: "sewing_stage_available",
                title: "مرحلة عمل جديدة متاحة",
                body: `${order.title} · مرحلة ${nextStage}`,
                href: "/workshop-market",
              })),
            );
          }
        }
        return { order: updated, step };
      });
      if (!completed) {
        res.status(409).json({
          error: "Only the assigned worker can complete the active stage",
        });
        return;
      }
      result = completed;
    } else if (action === "setSewingWorkerRoles") {
      const workshop = await sewingWorkshopForOwner(userId);
      const workerId = text(data.workerId, 120);
      const roleInput = Array.isArray(data.sewingRoles)
        ? data.sewingRoles
        : null;
      const sewingRoles = roleInput
        ? [
            ...new Set(
              roleInput.filter(
                (role): role is string =>
                  typeof role === "string" &&
                  ["cutting", "padding", "sewing"].includes(role),
              ),
            ),
          ]
        : [];
      if (
        !workshop ||
        !workerId ||
        !roleInput ||
        roleInput.length !== sewingRoles.length
      ) {
        res
          .status(400)
          .json({ error: "Valid sewing worker roles are required" });
        return;
      }
      const [membership] = await db
        .update(qworxMemberships)
        .set({ sewingRoles })
        .where(
          and(
            eq(qworxMemberships.workshopId, workshop.id),
            eq(qworxMemberships.workerId, workerId),
          ),
        )
        .returning();
      if (!membership) {
        res.status(404).json({ error: "Workshop worker not found" });
        return;
      }
      result = { workerId, sewingRoles: membership.sewingRoles };
    } else if (action === "setSewingWorkerPermissions") {
      const workshop = await sewingWorkshopForOwner(userId);
      const workerId = text(data.workerId, 120);
      if (
        !workshop ||
        !workerId ||
        typeof data.canConfirmReceipt !== "boolean"
      ) {
        res.status(400).json({ error: "Valid worker permission is required" });
        return;
      }
      const [membership] = await db
        .update(qworxMemberships)
        .set({
          canConfirmSewingReceipt: data.canConfirmReceipt,
        })
        .where(
          and(
            eq(qworxMemberships.workshopId, workshop.id),
            eq(qworxMemberships.workerId, workerId),
          ),
        )
        .returning();
      if (!membership) {
        res.status(404).json({ error: "Workshop worker not found" });
        return;
      }
      result = {
        workerId,
        canConfirmReceipt: membership.canConfirmSewingReceipt,
      };
    } else if (action === "confirmSewingReceipt") {
      const orderId = text(data.orderId, 36);
      const receivedFabricLengthMeters = Number(
        data.receivedFabricLengthMeters ?? 0,
      );
      if (
        !isUuid(orderId) ||
        !Number.isFinite(receivedFabricLengthMeters) ||
        receivedFabricLengthMeters < 0 ||
        receivedFabricLengthMeters > 1_000_000
      ) {
        res.status(400).json({ error: "Valid receipt details are required" });
        return;
      }
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const receipt = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(qworxSewingOrders)
          .where(eq(qworxSewingOrders.id, orderId))
          .for("update");
        if (
          !order ||
          order.receivedAt ||
          !["awaitingAcceptance", "awaitingFabric", "available"].includes(
            order.status,
          ) ||
          (Number(order.fabricLengthMeters) > 0 &&
            receivedFabricLengthMeters <= 0)
        )
          return null;
        const [ownerWorkshop] =
          profile?.role === "sewing"
            ? await tx
                .select({ id: qworxWorkshops.id })
                .from(qworxWorkshops)
                .where(eq(qworxWorkshops.ownerId, userId))
            : [];
        const isOwner =
          profile?.role === "sewing" && order.workshopId === ownerWorkshop?.id;
        const [membership] =
          profile?.role === "worker"
            ? await tx
                .select()
                .from(qworxMemberships)
                .where(
                  and(
                    eq(qworxMemberships.workshopId, order.workshopId),
                    eq(qworxMemberships.workerId, userId),
                  ),
                )
            : [];
        if (!isOwner && !membership?.canConfirmSewingReceipt) return null;
        const [updated] = await tx
          .update(qworxSewingOrders)
          .set({
            receivedAt: new Date(),
            receivedBy: userId,
            receivedFabricLengthMeters: receivedFabricLengthMeters.toFixed(2),
            status:
              order.status === "awaitingFabric" ? "available" : order.status,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxSewingOrders.id, order.id),
              isNull(qworxSewingOrders.receivedAt),
            ),
          )
          .returning();
        if (!updated) return null;
        const [sewingOwner] = await tx
          .select({ id: qworxWorkshops.ownerId, name: qworxWorkshops.name })
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.id, order.workshopId));
        const receiptBody = `تم تأكيد استلام ${receivedFabricLengthMeters} متر للطلب «${order.title}».`;
        if (sewingOwner && !isOwner) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: sewingOwner.id,
            recipientRole: "sewing",
            actorName: profile?.name ?? "عامل الورشة",
            kind: "sewing_order_received",
            title: "تم تأكيد استلام القماش",
            body: receiptBody,
            href: "/sewing",
          });
        }
        if (order.partnerWorkshopId) {
          const [partner] = await tx
            .select({ ownerId: qworxWorkshops.ownerId })
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, order.partnerWorkshopId));
          if (partner && partner.ownerId !== userId) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: partner.ownerId,
              recipientRole: "workshopOwner",
              actorName: profile?.name ?? "ورشة الخياطة",
              kind: "sewing_order_received",
              title: "تم تأكيد استلام طلب الخياطة",
              body: receiptBody,
              href: "/management/orders",
            });
          }
        }
        if (order.status === "awaitingFabric") {
          await tx
            .insert(qworxSewingOrderSteps)
            .values({
              orderId: order.id,
              workshopId: order.workshopId,
              stage: order.currentStage,
              status: "available",
            })
            .onConflictDoUpdate({
              target: [
                qworxSewingOrderSteps.orderId,
                qworxSewingOrderSteps.stage,
              ],
              set: { status: "available" },
            });
          const cutters = await tx
            .select({
              workerId: qworxMemberships.workerId,
              sewingRoles: qworxMemberships.sewingRoles,
            })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, order.workshopId),
                eq(qworxProfiles.role, "worker"),
              ),
            );
          const recipients = cutters
            .filter((member) =>
              (member.sewingRoles ?? []).includes(order.currentStage),
            )
            .map((member) => member.workerId);
          if (recipients.length) {
            await tx.insert(qworxNotifications).values(
              recipients.map((recipientUserId) => ({
                recipientUserId,
                recipientRole: "worker",
                actorName: sewingOwner?.name ?? "ورشة الخياطة",
                kind: "sewing_stage_available",
                title: "مرحلة تفصيل متاحة",
                body: `${order.title} · تم استلام القماش وأصبحت المرحلة جاهزة.`,
                href: "/workshop-market",
              })),
            );
          }
        }
        return updated;
      });
      if (!receipt) {
        res
          .status(403)
          .json({ error: "Receipt already confirmed or permission denied" });
        return;
      }
      result = { order: receipt };
    } else if (action === "createWorkshopOrder") {
      const workshop = await workshopForOwner(userId);
      const [actor] = await db
        .select({ name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const requestedTitle = text(data.title, 140);
      const customerName = text(data.customerName, 120);
      const customerPhone = text(data.customerPhone, 40);
      const customerAddress = text(data.customerAddress, 240);
      const totalAmount = Number(data.totalAmount ?? 0);
      const depositAmount = Number(data.depositAmount ?? 0);
      const workshopModelId = text(data.workshopModelId, 36);
      const requestedShape = text(data.shape, 80);
      const requestedSalonName = text(data.salonName, 120);
      const requestedTypeName = text(data.typeName, 120);
      const dimensions = text(data.dimensions, 2000);
      const requestedStageKeys = Array.isArray(data.stageKeys)
        ? data.stageKeys
        : null;
      const isSequentialStageOrder = requestedStageKeys !== null;
      const [stageSettings] = workshop
        ? await db
            .select()
            .from(qworxWorkshopSettings)
            .where(eq(qworxWorkshopSettings.workshopId, workshop.id))
        : [];
      const selectedStages = isSequentialStageOrder
        ? selectOrderStages(
            getWorkshopStages(stageSettings, true),
            requestedStageKeys,
          )
        : null;
      const specialty = text(data.specialty, 60);
      const notes = text(data.notes, 500);
      const deliveryDate = text(data.deliveryDate, 10) || null;
      const priority = text(data.priority, 20) || "normal";
      const assignmentMode = isSequentialStageOrder
        ? "open"
        : text(data.assignmentMode, 20) || "open";
      const workerId = isSequentialStageOrder
        ? null
        : text(data.workerId, 120) || null;
      const quantity = Number(data.quantity ?? 1);
      const productUnit = isSequentialStageOrder
        ? "قطعة"
        : text(data.productUnit, 30) || "قطعة";
      const normalizedMaterials = normalizeWorkshopOrderMaterials(data.materials);
      let materialInputs = normalizedMaterials.materials;
      const hasInvalidMaterialPayload =
        !isSequentialStageOrder &&
        (normalizedMaterials.invalid ||
        materialInputs.some(
          (material) =>
            (material.inventoryItemId && !isUuid(material.inventoryItemId)) ||
            !material.unit ||
            material.unit.length > 30 ||
            /[\u0000-\u001f]/.test(material.itemName),
        ));
      const deliveryDateValue = deliveryDate
        ? new Date(`${deliveryDate}T00:00:00.000Z`)
        : null;
      const validDate =
        !deliveryDate ||
        (/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) &&
          deliveryDateValue !== null &&
          !Number.isNaN(deliveryDateValue.getTime()) &&
          deliveryDateValue.toISOString().slice(0, 10) === deliveryDate);
      const title =
        requestedTitle ||
        text(data.modelName, 140) ||
        `${requestedShape || "صالون"} · ${quantity} ${productUnit}`;
      if (
        !workshop ||
        (isSequentialStageOrder
          ? !selectedStages
          : !specialty) ||
        !["normal", "urgent"].includes(priority) ||
        !["open", "direct"].includes(assignmentMode) ||
        (assignmentMode === "direct" && !workerId) ||
        (assignmentMode === "open" && workerId) ||
        !Number.isFinite(quantity) ||
        (isSequentialStageOrder
          ? !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000
          : quantity < 0.01 || quantity > 100_000) ||
        !Number.isFinite(totalAmount) ||
        totalAmount < 0 ||
        totalAmount > 1_000_000_000 ||
        !Number.isFinite(depositAmount) ||
        depositAmount < 0 ||
        depositAmount > totalAmount ||
        (workshopModelId !== "" && !isUuid(workshopModelId)) ||
        (!isSequentialStageOrder && !productUnit) ||
        hasInvalidMaterialPayload ||
        !validDate
      ) {
        res
          .status(400)
          .json({ error: "Valid workshop order details are required" });
        return;
      }
      const [selectedModel] = workshopModelId
        ? await db
            .select()
            .from(qworxWorkshopModels)
            .where(
              and(
                eq(qworxWorkshopModels.id, workshopModelId),
                eq(qworxWorkshopModels.workshopId, workshop.id),
              ),
            )
        : [];
      if (workshopModelId && !selectedModel) {
        res
          .status(400)
          .json({ error: "Selected model does not belong to this workshop" });
        return;
      }
      const [selectedSalon] = selectedModel?.salonId
        ? await db
            .select({ name: qworxWorkshopSalons.name })
            .from(qworxWorkshopSalons)
            .where(
              and(
                eq(qworxWorkshopSalons.id, selectedModel.salonId),
                eq(qworxWorkshopSalons.workshopId, workshop.id),
              ),
            )
        : [];
      const salonName = isSequentialStageOrder
        ? selectedModel
          ? text(
              selectedSalon?.name || requestedSalonName || selectedModel.name,
              120,
            )
          : requestedSalonName
        : "";
      const typeName = isSequentialStageOrder
        ? selectedModel
          ? text(
              selectedModel.variantName ||
                selectedModel.typeLabel ||
                requestedTypeName ||
                selectedModel.sofaType,
              120,
            )
          : requestedTypeName
        : "";
      const orderTitle = isSequentialStageOrder
        ? `${salonName} · ${typeName}`.slice(0, 140)
        : title;
      if (
        isSequentialStageOrder &&
        (!salonName || !typeName || !selectedStages?.length)
      ) {
        res
          .status(400)
          .json({ error: "Choose a salon and type, then select at least one stage" });
        return;
      }
      const stagePrices = isSequentialStageOrder && selectedStages
        ? await Promise.all(
            selectedStages.map(async (stage) => ({
              stage,
              price: await resolveWorkshopTaskPrices({
                workshopId: workshop.id,
                stageKey: stage.key,
                modelId: selectedModel?.id,
                units: quantity,
                allowLegacyZeroDefault: true,
              }),
            })),
          )
        : [];
      if (stagePrices.some((entry) => !entry.price)) {
        res.status(400).json({ error: "Set valid prices for the selected stages" });
        return;
      }
      let stockInventory: Array<{
        id: string;
        name: string;
        category: string;
        unit: string;
        quantity: string;
      }> = [];
      if (isSequentialStageOrder && selectedModel) {
        const [modelItems, costs, inventoryRows] = await Promise.all([
          db
            .select({
              materialId: qworxWorkshopModelItems.materialId,
              quantity: qworxWorkshopModelItems.quantity,
            })
            .from(qworxWorkshopModelItems)
            .where(eq(qworxWorkshopModelItems.modelId, selectedModel.id)),
          db
            .select()
            .from(qworxWorkshopMaterialCosts)
            .where(eq(qworxWorkshopMaterialCosts.workshopId, workshop.id)),
          db
            .select({
              id: qworxInventoryItems.id,
              name: qworxInventoryItems.name,
              category: qworxInventoryItems.category,
              unit: qworxInventoryItems.unit,
              quantity: qworxInventoryItems.quantity,
            })
            .from(qworxInventoryItems)
            .where(
              and(
                eq(qworxInventoryItems.workshopId, workshop.id),
                ne(qworxInventoryItems.category, "منتجات جاهزة"),
              ),
            ),
        ]);
        stockInventory = inventoryRows;
        materialInputs = deriveWorkshopOrderMaterials({
          model: selectedModel,
          modelItems,
          inventory: inventoryRows,
          costs,
          quantity,
        });
      }
      const materialItemIds = materialInputs.flatMap((material) =>
        material.inventoryItemId ? [material.inventoryItemId] : [],
      );
      const [worker] = workerId
        ? await db
            .select({ id: qworxProfiles.id, name: qworxProfiles.name })
            .from(qworxProfiles)
            .innerJoin(
              qworxMemberships,
              eq(qworxMemberships.workerId, qworxProfiles.id),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, workshop.id),
                eq(qworxProfiles.id, workerId),
                eq(qworxProfiles.role, "worker"),
              ),
            )
        : [];
      if (assignmentMode === "direct" && !worker) {
        res
          .status(400)
          .json({ error: "Selected worker is not linked to this workshop" });
        return;
      }
      const createdOrder = await db.transaction(async (tx) => {
        const linkedMaterialInputs = materialInputs.filter(
          (material) => material.inventoryItemId,
        );
        const materials = materialItemIds.length
          ? await tx
              .select()
              .from(qworxInventoryItems)
              .where(
                and(
                  eq(qworxInventoryItems.workshopId, workshop.id),
                  inArray(qworxInventoryItems.id, materialItemIds),
                  ne(qworxInventoryItems.category, "منتجات جاهزة"),
                ),
              )
          : [];
        if (materials.length !== linkedMaterialInputs.length) {
          return { invalidMaterials: true as const };
        }
        const [created] = await tx
          .insert(qworxWorkshopOrders)
          .values({
            workshopId: workshop.id,
            title: orderTitle,
            source: "direct",
            customerName,
            customerPhone,
            customerAddress,
            totalAmount: totalAmount.toFixed(2),
            depositAmount: depositAmount.toFixed(2),
            workshopModelId: selectedModel?.id ?? null,
            modelName: isSequentialStageOrder
              ? salonName
              : selectedModel?.name ?? (text(data.modelName, 140) || title),
            shape: isSequentialStageOrder
              ? typeName
              : requestedShape || selectedModel?.sofaType || "",
            dimensions:
              dimensions ||
              (selectedModel
                ? `${selectedModel.standardLengthCm}×${selectedModel.standardWidthCm} سم`
                : ""),
            trackingToken: randomBytes(32).toString("base64url"),
            specialty: isSequentialStageOrder
              ? selectedStages!.map((stage) => stage.label).join("، ")
              : specialty,
            notes: isSequentialStageOrder ? "" : notes,
            deliveryDate: isSequentialStageOrder ? null : deliveryDate,
            priority,
            stageKeys: isSequentialStageOrder
              ? selectedStages!.map((stage) => stage.key)
              : [],
            assignmentMode,
            status: isSequentialStageOrder
              ? "available"
              : assignmentMode === "direct"
                ? "reserved"
                : "available",
            workerId: isSequentialStageOrder ? null : worker?.id ?? null,
            quantity: quantity.toFixed(2),
            productUnit,
          })
          .returning();
        if (materialInputs.length) {
          const inventoryById = new Map(materials.map((item) => [item.id, item]));
          await tx.insert(qworxWorkshopOrderMaterials).values(
            materialInputs.map((input) => {
              const linkedItem = input.inventoryItemId
                ? inventoryById.get(input.inventoryItemId)
                : undefined;
              return {
                orderId: created.id,
                workshopId: workshop.id,
                inventoryItemId: linkedItem?.id ?? null,
                itemName: linkedItem?.name ?? input.itemName,
                category: linkedItem?.category ?? input.category,
                unit: linkedItem?.unit ?? input.unit,
                quantity: input.quantity.toFixed(2),
              };
            }),
          );
        }
        if (isSequentialStageOrder && selectedStages) {
          const plan = makeStageTaskPlan(selectedStages);
          await tx.insert(qworxTasks).values(
            plan.map((taskPlan) => {
              const selectedPrice = stagePrices.find(
                (entry) => entry.stage.key === taskPlan.stageKey,
              )?.price;
              const totalPriceCents =
                selectedPrice?.prices.reduce(
                  (sum, price) => sum + Math.round(price * 100),
                  0,
                ) ?? 0;
              return {
                workshopId: workshop.id,
                title: orderTitle,
                stage: taskPlan.stageKey,
                status: taskPlan.status,
                payDzd: totalPriceCents / 100,
                workMode: "market",
                pricingBasis: selectedPrice?.basis ?? "unit",
                unitNumber: 1,
                unitCount: quantity,
                workshopOrderId: created.id,
                workshopModelId: selectedModel?.id ?? null,
              };
            }),
          );
          const [readyStage] = selectedStages;
          const stageMembers = await tx
            .select({
              workerId: qworxMemberships.workerId,
              workshopRoles: qworxMemberships.workshopRoles,
            })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, workshop.id),
                eq(qworxProfiles.role, "worker"),
              ),
            );
          const recipients = workerIdsForStage(stageMembers, readyStage.key);
          if (recipients.length) {
            await tx.insert(qworxNotifications).values(
              recipients.map((recipientId) => ({
                recipientUserId: recipientId,
                recipientRole: "worker",
                actorName: workshop.name,
                kind: "workshop_order",
                title: stageReadyNotificationTitle(),
                body: `${salonName} · ${typeName} · ${readyStage.label}`,
                href: "/workshop-market",
              })),
            );
          }
        }
        await tx.insert(qworxWorkshopOrderEvents).values({
          orderId: created.id,
          workshopId: workshop.id,
          actorId: userId,
          actorName: actor?.name ?? workshop.name,
          status: created.status,
          note: "تم إنشاء طلبية الإنتاج.",
        });
        const recipientIds = isSequentialStageOrder
          ? []
          : worker
          ? [worker.id]
          : (
              await tx
                .select({ workerId: qworxMemberships.workerId })
                .from(qworxMemberships)
                .innerJoin(
                  qworxProfiles,
                  eq(qworxProfiles.id, qworxMemberships.workerId),
                )
                .where(
                  and(
                    eq(qworxMemberships.workshopId, workshop.id),
                    eq(qworxProfiles.role, "worker"),
                  ),
                )
            ).map((member) => member.workerId);
        if (recipientIds.length) {
          await tx.insert(qworxNotifications).values(
            recipientIds.map((recipientId) => ({
              recipientUserId: recipientId,
              recipientRole: "worker",
              actorName: workshop.name,
              kind: "workshop_order",
              title: worker ? "طلبية مسندة إليك" : "طلبية جديدة متاحة للفريق",
              body: `«${title}» · ${quantity} ${productUnit} · ${specialty}${deliveryDate ? ` · التسليم ${deliveryDate}` : ""}`,
              href: "/workshop-market",
            })),
          );
        }
        const stockShortage = isSequentialStageOrder
          ? materialInputs.some((material) => {
              const item = stockInventory.find(
                (entry) => entry.id === material.inventoryItemId,
              );
              return item && Number(item.quantity) < Number(material.quantity);
            })
          : false;
        return { order: created, stockShortage };
      });
      if ("invalidMaterials" in createdOrder) {
        res
          .status(400)
          .json({ error: "Selected materials must belong to this workshop" });
        return;
      }
      const order = createdOrder.order;
      result = isSequentialStageOrder
        ? { order, stockShortage: createdOrder.stockShortage }
        : { order };
    } else if (action === "assignWorkshopOrder") {
      const orderId = text(data.orderId, 36);
      const workerId = text(data.workerId, 120);
      const workshop = await workshopForOwner(userId);
      if (!workshop || !isUuid(orderId) || !workerId) {
        res
          .status(400)
          .json({ error: "Workshop, order, and worker are required" });
        return;
      }
      const assignment = await db.transaction(async (tx) => {
        const [worker] = await tx
          .select({ id: qworxProfiles.id, name: qworxProfiles.name })
          .from(qworxProfiles)
          .innerJoin(
            qworxMemberships,
            eq(qworxMemberships.workerId, qworxProfiles.id),
          )
          .where(
            and(
              eq(qworxMemberships.workshopId, workshop.id),
              eq(qworxProfiles.id, workerId),
              eq(qworxProfiles.role, "worker"),
            ),
          );
        if (!worker) return null;
        const [order] = await tx
          .update(qworxWorkshopOrders)
          .set({
            workerId,
            assignmentMode: "direct",
            status: "reserved",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxWorkshopOrders.id, orderId),
              eq(qworxWorkshopOrders.workshopId, workshop.id),
              eq(qworxWorkshopOrders.status, "available"),
              isNull(qworxWorkshopOrders.workerId),
              sql`jsonb_array_length(${qworxWorkshopOrders.stageKeys}) = 0`,
            ),
          )
          .returning();
        if (!order) return { conflict: true as const };
        await tx.insert(qworxWorkshopOrderEvents).values({
          orderId: order.id,
          workshopId: workshop.id,
          actorId: userId,
          actorName: workshop.name,
          status: "reserved",
          note: `تم إسناد الطلبية إلى ${worker.name}.`,
        });
        await tx.insert(qworxNotifications).values({
          recipientUserId: worker.id,
          recipientRole: "worker",
          actorName: workshop.name,
          kind: "workshop_order",
          title: "طلبية مسندة إليك",
          body: `أسندت إليك ورشة ${workshop.name} الطلبية «${order.title}».`,
          href: "/workshop-market",
        });
        return { order };
      });
      if (!assignment) {
        res
          .status(404)
          .json({ error: "Worker is not linked to this workshop" });
        return;
      }
      if ("conflict" in assignment) {
        res.status(409).json({ error: "This order is no longer available" });
        return;
      }
      result = { order: assignment.order };
    } else if (action === "bookWorkshopOrder") {
      const orderId = text(data.orderId, 36);
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "worker" || !isUuid(orderId)) {
        res
          .status(profile?.role !== "worker" ? 403 : 400)
          .json({ error: "A worker and valid order are required" });
        return;
      }
      const booked = await db.transaction(async (tx) => {
        const [member] = await tx
          .select({
            orderId: qworxWorkshopOrders.id,
            workshopId: qworxWorkshopOrders.workshopId,
            title: qworxWorkshopOrders.title,
            ownerId: qworxWorkshops.ownerId,
            workshopName: qworxWorkshops.name,
          })
          .from(qworxWorkshopOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopOrders.workshopId),
          )
          .innerJoin(
            qworxMemberships,
            eq(qworxMemberships.workshopId, qworxWorkshopOrders.workshopId),
          )
          .where(
            and(
              eq(qworxWorkshopOrders.id, orderId),
              eq(qworxMemberships.workerId, userId),
            ),
          );
        if (!member) return null;
        const [updated] = await tx
          .update(qworxWorkshopOrders)
          .set({
            workerId: userId,
            status: "reserved",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxWorkshopOrders.id, orderId),
              eq(qworxWorkshopOrders.assignmentMode, "open"),
              eq(qworxWorkshopOrders.status, "available"),
              isNull(qworxWorkshopOrders.workerId),
              sql`jsonb_array_length(${qworxWorkshopOrders.stageKeys}) = 0`,
            ),
          )
          .returning();
        if (!updated) return { conflict: true as const };
        await tx.insert(qworxWorkshopOrderEvents).values({
          orderId: updated.id,
          workshopId: member.workshopId,
          actorId: userId,
          actorName: profile.name,
          status: "reserved",
          note: "حجزت الطلبية للعمل في الورشة.",
        });
        await tx.insert(qworxNotifications).values({
          recipientUserId: member.ownerId,
          recipientRole: "workshopOwner",
          actorName: profile.name,
          kind: "workshop_order_booked",
          title: "حجز حرفي طلبية للعمل",
          body: `حجز ${profile.name} الطلبية «${member.title}».`,
          href: "/management/orders",
        });
        return { order: updated, workshopName: member.workshopName };
      });
      if (!booked) {
        res
          .status(404)
          .json({ error: "Order or workshop membership not found" });
        return;
      }
      if ("conflict" in booked) {
        res.status(409).json({ error: "This order was already booked" });
        return;
      }
      result = {
        order: workerWorkshopOrderView({
          ...booked.order,
          workshopName: booked.workshopName,
        }),
      };
    } else if (action === "updateWorkshopOrderStatus") {
      const orderId = text(data.orderId, 36);
      const nextStatus = text(data.status, 20);
      const requestedCompletedQuantity =
        data.completedQuantity === undefined
          ? null
          : Number(data.completedQuantity);
      if (
        !isUuid(orderId) ||
        !["inProgress", "completed"].includes(nextStatus)
      ) {
        res.status(400).json({ error: "Valid order and status are required" });
        return;
      }
      if (
        nextStatus === "completed" &&
        requestedCompletedQuantity !== null &&
        (!Number.isFinite(requestedCompletedQuantity) ||
          requestedCompletedQuantity < 0.01 ||
          requestedCompletedQuantity > 100_000)
      ) {
        res
          .status(400)
          .json({ error: "A positive completed quantity is required" });
        return;
      }
      const changed = await db.transaction(async (tx) => {
        const [order] = await tx
          .select({
            id: qworxWorkshopOrders.id,
            workshopId: qworxWorkshopOrders.workshopId,
            workerId: qworxWorkshopOrders.workerId,
            status: qworxWorkshopOrders.status,
            stageKeys: qworxWorkshopOrders.stageKeys,
            title: qworxWorkshopOrders.title,
            quantity: qworxWorkshopOrders.quantity,
            productUnit: qworxWorkshopOrders.productUnit,
            ownerId: qworxWorkshops.ownerId,
            workshopName: qworxWorkshops.name,
          })
          .from(qworxWorkshopOrders)
          .innerJoin(
            qworxWorkshops,
            eq(qworxWorkshops.id, qworxWorkshopOrders.workshopId),
          )
          .where(eq(qworxWorkshopOrders.id, orderId))
          .for("update");
        if (!order) return null;
        const [profile] = await tx
          .select({ role: qworxProfiles.role, name: qworxProfiles.name })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId));
        const isOwner =
          profile?.role === "workshopOwner" && order.ownerId === userId;
        const [membership] =
          profile?.role === "worker" && order.workerId === userId
            ? await tx
                .select({ workerId: qworxMemberships.workerId })
                .from(qworxMemberships)
                .where(
                  and(
                    eq(qworxMemberships.workshopId, order.workshopId),
                    eq(qworxMemberships.workerId, userId),
                  ),
                )
            : [];
        const isAssignedWorker = !!membership;
        if (!isOwner && !isAssignedWorker) return { forbidden: true as const };
        const allowed =
          order.stageKeys.length === 0 &&
          ((order.status === "reserved" && nextStatus === "inProgress") ||
            (order.status === "inProgress" && nextStatus === "completed"));
        if (!allowed) return { conflict: true as const };

        const completedQuantity =
          requestedCompletedQuantity ?? Number(order.quantity);
        let eventNote = "";
        if (nextStatus === "inProgress") {
          const requiredMaterials = await tx
            .select()
            .from(qworxWorkshopOrderMaterials)
            .where(eq(qworxWorkshopOrderMaterials.orderId, order.id))
            .orderBy(asc(qworxWorkshopOrderMaterials.createdAt));
          const requiredInventoryIds = requiredMaterials.flatMap((item) =>
            item.inventoryItemId ? [item.inventoryItemId] : [],
          );
          const stockItems = requiredInventoryIds.length
            ? await tx
                .select()
                .from(qworxInventoryItems)
                .where(
                  and(
                    eq(qworxInventoryItems.workshopId, order.workshopId),
                    inArray(qworxInventoryItems.id, requiredInventoryIds),
                  ),
                )
                .for("update")
            : [];
          const insufficientMaterials = requiredMaterials.flatMap(
            (requirement) => {
              if (!requirement.inventoryItemId) return [];
              const stock = stockItems.find(
                (item) => item.id === requirement.inventoryItemId,
              );
              const available = Number(stock?.quantity ?? 0);
              const required = Number(requirement.quantity);
              return available < required
                ? [
                    {
                      itemName: requirement.itemName,
                      required,
                      available,
                      unit: requirement.unit,
                    },
                  ]
                : [];
            },
          );
          if (insufficientMaterials.length) {
            return { insufficientMaterials, isOwner };
          }
          for (const requirement of requiredMaterials) {
            if (!requirement.inventoryItemId) continue;
            const [updatedStock] = await tx
              .update(qworxInventoryItems)
              .set({
                quantity: sql`${qworxInventoryItems.quantity} - ${requirement.quantity}`,
              })
              .where(
                and(
                  eq(qworxInventoryItems.id, requirement.inventoryItemId),
                  eq(qworxInventoryItems.workshopId, order.workshopId),
                  gte(qworxInventoryItems.quantity, requirement.quantity),
                ),
              )
              .returning();
            if (!updatedStock) {
              throw new Error(
                "Workshop inventory changed while starting production",
              );
            }
            const now = new Date();
            await tx
              .update(qworxWorkshopOrderMaterials)
              .set({ deductedAt: now })
              .where(
                and(
                  eq(qworxWorkshopOrderMaterials.id, requirement.id),
                  isNull(qworxWorkshopOrderMaterials.deductedAt),
                ),
              );
            await tx.insert(qworxInventoryMovements).values({
              workshopId: order.workshopId,
              itemId: updatedStock.id,
              kind: "order_consumption",
              quantity: requirement.quantity,
              note: `استهلاك مواد الطلبية «${order.title}»`,
              referenceType: "workshop_order",
              referenceId: `workshop-order:${order.id}:consumed`,
            });
          }
          eventNote = requiredMaterials.length
            ? "بدأ التنفيذ وتم خصم المواد المطلوبة من مخزون الورشة."
            : "بدأ تنفيذ الطلبية.";
        } else {
          // Serialize production of identical finished items for this workshop.
          await tx
            .select({ id: qworxWorkshops.id })
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, order.workshopId))
            .for("update");
          const [finishedItem] = await tx
            .select()
            .from(qworxInventoryItems)
            .where(
              and(
                eq(qworxInventoryItems.workshopId, order.workshopId),
                eq(qworxInventoryItems.name, order.title),
                eq(qworxInventoryItems.category, "منتجات جاهزة"),
                eq(qworxInventoryItems.unit, order.productUnit),
              ),
            )
            .limit(1)
            .for("update");
          const [producedItem] = finishedItem
            ? await tx
                .update(qworxInventoryItems)
                .set({
                  quantity: sql`${qworxInventoryItems.quantity} + ${completedQuantity.toFixed(2)}`,
                })
                .where(eq(qworxInventoryItems.id, finishedItem.id))
                .returning()
            : await tx
                .insert(qworxInventoryItems)
                .values({
                  workshopId: order.workshopId,
                  name: order.title,
                  category: "منتجات جاهزة",
                  quantity: completedQuantity.toFixed(2),
                  unit: order.productUnit,
                  minimumQuantity: "0",
                })
                .returning();
          await tx.insert(qworxInventoryMovements).values({
            workshopId: order.workshopId,
            itemId: producedItem.id,
            kind: "order_production",
            quantity: completedQuantity.toFixed(2),
            note: `إنتاج الطلبية «${order.title}»`,
            referenceType: "workshop_order",
            referenceId: `workshop-order:${order.id}:produced`,
          });
          eventNote = `اكتمل العمل وأضيف ${completedQuantity} ${order.productUnit} إلى مخزون المنتجات الجاهزة.`;
        }

        const [updated] = await tx
          .update(qworxWorkshopOrders)
          .set({
            status: nextStatus,
            ...(nextStatus === "completed"
              ? { producedQuantity: completedQuantity.toFixed(2) }
              : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(qworxWorkshopOrders.id, orderId),
              eq(qworxWorkshopOrders.status, order.status),
            ),
          )
          .returning();
        if (!updated) return { conflict: true as const };
        await tx.insert(qworxWorkshopOrderEvents).values({
          orderId: order.id,
          workshopId: order.workshopId,
          actorId: userId,
          actorName: profile.name,
          status: nextStatus,
          note: eventNote,
        });
        if (isAssignedWorker) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: order.ownerId,
            recipientRole: "workshopOwner",
            actorName: profile.name,
            kind: "workshop_order_status",
            title:
              nextStatus === "completed"
                ? "تم إنجاز طلبية"
                : "بدأ تنفيذ الطلبية",
            body: `${profile.name} حدّث حالة «${order.title}».`,
            href: "/management/orders",
          });
        }
        return { order: updated, workshopName: order.workshopName, isOwner };
      });
      if (!changed) {
        res.status(404).json({ error: "Order not found" });
        return;
      }
      if ("forbidden" in changed) {
        res.status(403).json({
          error:
            "Only the workshop owner or assigned worker can update this order",
        });
        return;
      }
      if ("conflict" in changed) {
        res
          .status(409)
          .json({ error: "Order status has changed; refresh and try again" });
        return;
      }
      if ("insufficientMaterials" in changed) {
        res.status(409).json(
          changed.isOwner
            ? {
                error: "Insufficient workshop materials",
                code: "INSUFFICIENT_WORKSHOP_MATERIALS",
                materials: changed.insufficientMaterials,
              }
            : {
                error: "The workshop cannot start this order yet",
                code: "INSUFFICIENT_WORKSHOP_MATERIALS",
              },
        );
        return;
      }
      result = {
        order: changed.isOwner
          ? { ...changed.order, workshopName: changed.workshopName }
          : workerWorkshopOrderView({
              ...changed.order,
              workshopName: changed.workshopName,
            }),
      };
    } else if (action === "saveWorkshopSettings") {
      const workshop = await workforceWorkshopForOwner(userId);
      const stages = validateWorkshopStages(data.stages);
      const payrollPeriod = data.payrollPeriod;
      const payrollStartDay = Number(data.payrollStartDay ?? 6);
      if (
        !workshop ||
        !stages ||
        !isPayrollPeriod(payrollPeriod) ||
        !Number.isInteger(payrollStartDay) ||
        payrollStartDay < 0 ||
        payrollStartDay > 6
      ) {
        res.status(400).json({
          error: "Valid workshop stages and payroll settings are required",
        });
        return;
      }
      const [settings] = await db
        .insert(qworxWorkshopSettings)
        .values({
          workshopId: workshop.id,
          stages,
          payrollPeriod,
          payrollStartDay,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: qworxWorkshopSettings.workshopId,
          set: {
            stages,
            payrollPeriod,
            payrollStartDay,
            updatedAt: new Date(),
          },
        })
        .returning();
      result = { settings };
    } else if (action === "saveWorkshopStagePrice") {
      const workshop = await workforceWorkshopForOwner(userId);
      const stageKey = text(data.stageKey, 48);
      const basis = data.basis;
      const priceDzd = optionalMoney(data.priceDzd);
      const modelId = text(data.modelId, 50);
      const { stage } = workshop
        ? await stageForWorkOwner(userId, workshop.id, stageKey)
        : { stage: undefined };
      const linkedModel =
        workshop && modelId
          ? await linkedWorkshopModelId(workshop.id, modelId)
          : { valid: true as const, modelId: null, kind: null };
      if (
        !workshop ||
        !stage ||
        !isPricingBasis(basis) ||
        priceDzd === undefined ||
        priceDzd === null ||
        !linkedModel.valid
      ) {
        res.status(400).json({
          error: "Valid active stage, price, and optional model are required",
        });
        return;
      }
      if (linkedModel.modelId && linkedModel.kind === "sewing") {
        const [price] = await db
          .insert(qworxSewingModelStagePrices)
          .values({
            modelId: linkedModel.modelId,
            stageKey,
            basis,
            priceDzd,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              qworxSewingModelStagePrices.modelId,
              qworxSewingModelStagePrices.stageKey,
            ],
            set: { basis, priceDzd, updatedAt: new Date() },
          })
          .returning();
        result = { price };
      } else if (linkedModel.modelId) {
        const [price] = await db
          .insert(qworxWorkshopModelStagePrices)
          .values({
            modelId: linkedModel.modelId,
            stageKey,
            basis,
            priceDzd,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              qworxWorkshopModelStagePrices.modelId,
              qworxWorkshopModelStagePrices.stageKey,
            ],
            set: { basis, priceDzd, updatedAt: new Date() },
          })
          .returning();
        result = { price };
      } else {
        const [price] = await db
          .insert(qworxWorkshopStagePrices)
          .values({
            workshopId: workshop.id,
            stageKey,
            basis,
            priceDzd,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              qworxWorkshopStagePrices.workshopId,
              qworxWorkshopStagePrices.stageKey,
            ],
            set: { basis, priceDzd, updatedAt: new Date() },
          })
          .returning();
        result = { price };
      }
    } else if (action === "createTask") {
      const workshop = await workforceWorkshopForOwner(userId);
      const title = text(data.title, 140);
      const stageKey = text(data.stage, 48);
      const units = Number(data.units ?? 1);
      const workerId = text(data.workerId, 100);
      const manualPrice = optionalMoney(data.manualPriceDzd ?? data.payDzd);
      const { stage, settings } = workshop
        ? await stageForWorkOwner(userId, workshop.id, stageKey)
        : { stage: undefined, settings: undefined };
      const linkedOrder = workshop
        ? await linkedWorkshopOrderId(workshop.id, data.orderId)
        : { valid: false as const, orderId: null };
      const linkedModel = workshop
        ? await linkedWorkshopModelId(workshop.id, data.modelId)
        : { valid: false as const, modelId: null, kind: null };
      const [assignedWorker] =
        workshop && workerId
          ? await db
              .select({ workerId: qworxMemberships.workerId })
              .from(qworxMemberships)
              .innerJoin(
                qworxProfiles,
                eq(qworxProfiles.id, qworxMemberships.workerId),
              )
              .where(
                and(
                  eq(qworxMemberships.workshopId, workshop.id),
                  eq(qworxMemberships.workerId, workerId),
                  eq(qworxProfiles.role, "worker"),
                ),
              )
          : [];
      const operation = workerId ? "assign" : "create_market";
      const allowedMode = stage && workModeAllows(stage.workMode, operation);
      const priced =
        workshop && stage && manualPrice !== null
          ? await resolveWorkshopTaskPrices({
              workshopId: workshop.id,
              stageKey,
              modelId: linkedModel.modelId,
              manualPriceDzd: manualPrice,
              units,
              allowLegacyZeroDefault: !settings,
            })
          : workshop && stage && manualPrice === undefined
            ? await resolveWorkshopTaskPrices({
                workshopId: workshop.id,
                stageKey,
                modelId: linkedModel.modelId,
                units,
                allowLegacyZeroDefault: !settings,
              })
            : null;
      if (
        !workshop ||
        !title ||
        !stage ||
        !allowedMode ||
        !isValidTaskUnits(units) ||
        manualPrice === null ||
        !linkedOrder.valid ||
        !linkedModel.valid ||
        (workerId && !assignedWorker) ||
        (!workerId && stage.workMode !== "market") ||
        (workerId && stage.workMode !== "assigned") ||
        !priced
      ) {
        res.status(400).json({
          error:
            "Valid work, stage mode, units, worker, and price are required",
        });
        return;
      }
      const tasks = await insertTaskBatch({
        workshopId: workshop.id,
        title,
        stage: stageKey,
        workerId: workerId || null,
        status: workerId ? "inProgress" : "available",
        workMode: stage.workMode,
        pricingBasis: priced.basis,
        prices: priced.prices,
        workshopOrderId: linkedOrder.orderId,
        workshopModelId: linkedModel.modelId,
      });
      const recipients = workerId
        ? [{ workerId }]
        : await db
            .select({ workerId: qworxMemberships.workerId })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, workshop.id),
                eq(qworxProfiles.role, "worker"),
              ),
            );
      if (recipients.length) {
        await db.insert(qworxNotifications).values(
          recipients.map(({ workerId: recipient }) => ({
            recipientUserId: recipient,
            recipientRole: "worker",
            actorName: workshop.name,
            kind: "new_work",
            title: workerId ? "عمل مسند إليك" : "عمل جديد في سوق الورشة",
            body: workerId
              ? `أسندت إليك الورشة «${title}».`
              : `أضيفت «${title}» إلى سوق العمل.`,
            href: "/workshop-market",
          })),
        );
      }
      result = { tasks, batchId: tasks[0]?.batchId ?? null };
    } else if (action === "recordOwnTask") {
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const workshopId = text(data.workshopId, 50);
      const stageKey = text(data.stage, 48);
      const title = text(data.title, 140);
      const units = Number(data.units ?? 1);
      const manualPrice = optionalMoney(data.manualPriceDzd);
      const [membership] =
        workshopId && isUuid(workshopId)
          ? await db
              .select()
              .from(qworxMemberships)
              .where(
                and(
                  eq(qworxMemberships.workshopId, workshopId),
                  eq(qworxMemberships.workerId, userId),
                ),
              )
          : [];
      const access =
        membership && profile
          ? canWorkerUseWorkshop({
              profileRole: profile.role,
              workerId: userId,
              membershipWorkerId: membership.workerId,
              workshopId,
              membershipWorkshopId: membership.workshopId,
            })
          : false;
      const { stage } = access
        ? await stageForWorkshop(workshopId, stageKey)
        : { stage: undefined };
      const linkedOrder = access
        ? await linkedWorkshopOrderId(workshopId, data.orderId)
        : { valid: false as const, orderId: null };
      const linkedModel = access
        ? await linkedWorkshopModelId(workshopId, data.modelId)
        : { valid: false as const, modelId: null, kind: null };
      const priced =
        access && stage && manualPrice !== null
          ? await resolveWorkshopTaskPrices({
              workshopId,
              stageKey,
              modelId: linkedModel.modelId,
              manualPriceDzd: manualPrice,
              units,
            })
          : access && stage && manualPrice === undefined
            ? await resolveWorkshopTaskPrices({
                workshopId,
                stageKey,
                modelId: linkedModel.modelId,
                units,
              })
            : null;
      if (
        !access ||
        !stage ||
        !workModeAllows(stage.workMode, "self_report") ||
        !title ||
        !isValidTaskUnits(units) ||
        manualPrice === null ||
        !linkedOrder.valid ||
        !linkedModel.valid ||
        !priced
      ) {
        res.status(403).json({
          error: "A valid self-report stage and linked workshop are required",
        });
        return;
      }
      const [workshop] = await db
        .select()
        .from(qworxWorkshops)
        .where(eq(qworxWorkshops.id, workshopId));
      const tasks = await insertTaskBatch({
        workshopId,
        title,
        stage: stageKey,
        workerId: userId,
        status: "completed",
        workMode: stage.workMode,
        pricingBasis: priced.basis,
        prices: priced.prices,
        workshopOrderId: linkedOrder.orderId,
        workshopModelId: linkedModel.modelId,
      });
      if (workshop) {
        const [ownerProfile] = await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, workshop.ownerId));
        await db.insert(qworxNotifications).values({
          recipientUserId: workshop.ownerId,
          recipientRole:
            ownerProfile?.role === "sewing" ? "sewing" : "workshopOwner",
          actorName: profile?.name ?? "حرفي",
          kind: "task_completed",
          title: "سجل العامل إنجازاً",
          body: `سجّل ${profile?.name ?? "الحرفي"} إنجاز «${title}».`,
          href:
            ownerProfile?.role === "sewing" ? "/sewing" : "/management/workers",
        });
      }
      result = { tasks };
    } else if (action === "recordWorkerTask") {
      const workshop = await workforceWorkshopForOwner(userId);
      const workerId = text(data.workerId, 100);
      const stageKey = text(data.stage, 48);
      const title = text(data.title, 140);
      const units = Number(data.units ?? 1);
      const manualPrice = optionalMoney(data.manualPriceDzd);
      const [membership] = workshop
        ? await db
            .select({ workerId: qworxMemberships.workerId })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, workshop.id),
                eq(qworxMemberships.workerId, workerId),
                eq(qworxProfiles.role, "worker"),
              ),
            )
        : [];
      const { stage } = workshop
        ? await stageForWorkOwner(userId, workshop.id, stageKey)
        : { stage: undefined };
      const linkedOrder = workshop
        ? await linkedWorkshopOrderId(workshop.id, data.orderId)
        : { valid: false as const, orderId: null };
      const linkedModel = workshop
        ? await linkedWorkshopModelId(workshop.id, data.modelId)
        : { valid: false as const, modelId: null, kind: null };
      const priced =
        workshop && stage && manualPrice !== null
          ? await resolveWorkshopTaskPrices({
              workshopId: workshop.id,
              stageKey,
              modelId: linkedModel.modelId,
              manualPriceDzd: manualPrice,
              units,
            })
          : workshop && stage && manualPrice === undefined
            ? await resolveWorkshopTaskPrices({
                workshopId: workshop.id,
                stageKey,
                modelId: linkedModel.modelId,
                units,
              })
            : null;
      if (
        !workshop ||
        !membership ||
        !stage ||
        !workModeAllows(stage.workMode, "owner_record") ||
        !title ||
        !isValidTaskUnits(units) ||
        manualPrice === null ||
        !linkedOrder.valid ||
        !linkedModel.valid ||
        !priced
      ) {
        res.status(400).json({
          error:
            "Valid owner-record stage, worker, units, and price are required",
        });
        return;
      }
      const tasks = await insertTaskBatch({
        workshopId: workshop.id,
        title,
        stage: stageKey,
        workerId,
        status: "completed",
        workMode: stage.workMode,
        pricingBasis: priced.basis,
        prices: priced.prices,
        workshopOrderId: linkedOrder.orderId,
        workshopModelId: linkedModel.modelId,
      });
      result = { tasks };
    } else if (action === "updateTaskPay") {
      const workshop = await workforceWorkshopForOwner(userId);
      const taskId = text(data.taskId, 50);
      const payDzd = optionalMoney(data.payDzd);
      const [task] =
        workshop && isUuid(taskId) && payDzd !== null && payDzd !== undefined
          ? await db
              .update(qworxTasks)
              .set({ payDzd, pricingBasis: "manual" })
              .where(
                and(
                  eq(qworxTasks.id, taskId),
                  eq(qworxTasks.workshopId, workshop.id),
                  eq(qworxTasks.status, "available"),
                  isNull(qworxTasks.workerId),
                ),
              )
              .returning()
          : [];
      if (!task) {
        res
          .status(404)
          .json({ error: "Available task not found in this workshop" });
        return;
      }
      result = { task };
    } else if (action === "cancelTask") {
      const workshop = await workforceWorkshopForOwner(userId);
      const taskId = text(data.taskId, 50);
      const [task] =
        workshop && isUuid(taskId)
          ? await db
              .update(qworxTasks)
              .set({ status: "cancelled" })
              .where(
                and(
                  eq(qworxTasks.id, taskId),
                  eq(qworxTasks.workshopId, workshop.id),
                  eq(qworxTasks.status, "available"),
                  isNull(qworxTasks.workerId),
                ),
              )
              .returning()
          : [];
      if (!task) {
        res
          .status(404)
          .json({ error: "Available task not found in this workshop" });
        return;
      }
      result = { task };
    } else if (action === "claimTask") {
      const taskId = text(data.taskId, 50);
      const units = Number(data.units ?? 1);
      const [profile] = await db
        .select({ role: qworxProfiles.role, name: qworxProfiles.name })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const [targetTask] = isUuid(taskId)
        ? await db.select().from(qworxTasks).where(eq(qworxTasks.id, taskId))
        : [];
      const [stageOrder] = targetTask?.workshopOrderId
        ? await db
            .select({ stageKeys: qworxWorkshopOrders.stageKeys })
            .from(qworxWorkshopOrders)
            .where(eq(qworxWorkshopOrders.id, targetTask.workshopOrderId))
        : [];
      const isSequentialStageOrder = Boolean(stageOrder?.stageKeys?.length);
      const [membership] = targetTask
        ? await db
            .select()
            .from(qworxMemberships)
            .where(
              and(
                eq(qworxMemberships.workshopId, targetTask.workshopId),
                eq(qworxMemberships.workerId, userId),
              ),
            )
        : [];
      if (
        profile?.role !== "worker" ||
        !targetTask ||
        !membership ||
        !isValidTaskUnits(units) ||
        !canWorkerUseWorkshop({
          profileRole: profile.role,
          workerId: userId,
          membershipWorkerId: membership.workerId,
          workshopId: targetTask.workshopId,
          membershipWorkshopId: membership.workshopId,
        })
      ) {
        res.status(403).json({ error: "Worker profile required" });
        return;
      }
      if (targetTask.workMode !== "market") {
        res
          .status(403)
          .json({ error: "This stage does not allow market claims" });
        return;
      }
      if (!workerCanSeeStage(membership, targetTask.stage)) {
        res.status(403).json({ error: "This stage is outside your workshop roles" });
        return;
      }
      if (isSequentialStageOrder && units !== 1) {
        res.status(400).json({ error: "A stage task can only be claimed once" });
        return;
      }
      if (isSequentialStageOrder) {
        const claimResult = await db.transaction(async (tx) => {
          const [order] = await tx
            .select()
            .from(qworxWorkshopOrders)
            .where(eq(qworxWorkshopOrders.id, targetTask.workshopOrderId!))
            .for("update");
          if (
            !order ||
            !order.stageKeys.includes(targetTask.stage) ||
            !["available", "inProgress"].includes(order.status)
          ) {
            return { conflict: true as const };
          }
          const [candidate] = await tx
            .select()
            .from(qworxTasks)
            .where(
              and(
                eq(qworxTasks.id, targetTask.id),
                eq(qworxTasks.workshopId, targetTask.workshopId),
                eq(qworxTasks.status, "available"),
                isNull(qworxTasks.workerId),
                isNull(qworxTasks.bookedFor),
              ),
            )
            .for("update");
          if (!candidate) return { conflict: true as const };
          const targetStageIndex = order.stageKeys.indexOf(targetTask.stage);
          const priorStageKeys = order.stageKeys.slice(0, targetStageIndex);
          const priorStageTasks = priorStageKeys.length
            ? await tx
                .select({
                  stage: qworxTasks.stage,
                  status: qworxTasks.status,
                })
                .from(qworxTasks)
                .where(
                  and(
                    eq(qworxTasks.workshopOrderId, order.id),
                    inArray(qworxTasks.stage, priorStageKeys),
                  ),
                )
            : [];
          if (
            !canClaimSelectedStageTask({
              selectedStageKeys: order.stageKeys,
              targetStageKey: targetTask.stage,
              taskStatus: candidate.status,
              workerId: candidate.workerId,
              bookedFor: candidate.bookedFor,
              workerRoles: membership.workshopRoles,
              priorStageStatuses: priorStageTasks.map((task) => ({
                stageKey: task.stage,
                status: task.status,
              })),
            })
          ) {
            return { conflict: true as const };
          }
          if (order.status === "available") {
            const requirements = await tx
              .select()
              .from(qworxWorkshopOrderMaterials)
              .where(eq(qworxWorkshopOrderMaterials.orderId, order.id))
              .orderBy(asc(qworxWorkshopOrderMaterials.createdAt));
            const inventoryIds = requirements.flatMap((requirement) =>
              requirement.inventoryItemId ? [requirement.inventoryItemId] : [],
            );
            const stockItems = inventoryIds.length
              ? await tx
                  .select()
                  .from(qworxInventoryItems)
                  .where(
                    and(
                      eq(qworxInventoryItems.workshopId, order.workshopId),
                      inArray(qworxInventoryItems.id, inventoryIds),
                    ),
                  )
                  .for("update")
              : [];
            const insufficientMaterials = requirements.flatMap((requirement) => {
              if (!requirement.inventoryItemId) return [];
              const stock = stockItems.find(
                (item) => item.id === requirement.inventoryItemId,
              );
              return Number(stock?.quantity ?? 0) < Number(requirement.quantity)
                ? [
                    {
                      itemName: requirement.itemName,
                      required: Number(requirement.quantity),
                      available: Number(stock?.quantity ?? 0),
                    },
                  ]
                : [];
            });
            if (insufficientMaterials.length) {
              return { insufficientMaterials } as const;
            }
            for (const requirement of requirements) {
              if (!requirement.inventoryItemId || requirement.deductedAt) continue;
              const [updatedStock] = await tx
                .update(qworxInventoryItems)
                .set({
                  quantity: sql`${qworxInventoryItems.quantity} - ${requirement.quantity}`,
                })
                .where(
                  and(
                    eq(qworxInventoryItems.id, requirement.inventoryItemId),
                    eq(qworxInventoryItems.workshopId, order.workshopId),
                    gte(qworxInventoryItems.quantity, requirement.quantity),
                  ),
                )
                .returning();
              if (!updatedStock) throw new Error("Inventory changed during task claim");
              const now = new Date();
              await tx
                .update(qworxWorkshopOrderMaterials)
                .set({ deductedAt: now })
                .where(
                  and(
                    eq(qworxWorkshopOrderMaterials.id, requirement.id),
                    isNull(qworxWorkshopOrderMaterials.deductedAt),
                  ),
                );
              await tx.insert(qworxInventoryMovements).values({
                workshopId: order.workshopId,
                itemId: updatedStock.id,
                kind: "order_consumption",
                quantity: requirement.quantity,
                note: `استهلاك مواد الطلبية «${order.title}»`,
                referenceType: "workshop_order",
                referenceId: `workshop-order:${order.id}:consumed`,
              });
            }
            await tx
              .update(qworxWorkshopOrders)
              .set({ status: "inProgress", updatedAt: new Date() })
              .where(
                and(
                  eq(qworxWorkshopOrders.id, order.id),
                  eq(qworxWorkshopOrders.status, "available"),
                ),
              );
            await tx.insert(qworxWorkshopOrderEvents).values({
              orderId: order.id,
              workshopId: order.workshopId,
              actorId: userId,
              actorName: profile?.name ?? "حرفي",
              status: "inProgress",
              note: requirements.length
                ? "بدأ التنفيذ وتم خصم المواد المطلوبة من مخزون الورشة."
                : "بدأ تنفيذ الطلبية.",
            });
          }
          const [claimedTask] = await tx
            .update(qworxTasks)
            .set({
              workerId: userId,
              status: "inProgress",
              bookedFor: currentAlgiersDate(),
            })
            .where(
              and(
                eq(qworxTasks.id, candidate.id),
                eq(qworxTasks.status, "available"),
                isNull(qworxTasks.workerId),
                isNull(qworxTasks.bookedFor),
              ),
            )
            .returning();
          return claimedTask
            ? { task: claimedTask }
            : { conflict: true as const };
        });
        if ("insufficientMaterials" in claimResult) {
          res.status(409).json({ error: "الطلبية غير متاحة حالياً" });
          return;
        }
        if (!("task" in claimResult) || !claimResult.task) {
          res.status(409).json({ error: "المرحلة غير جاهزة أو حجزها عامل آخر" });
          return;
        }
        const [orderSummary] = await db
          .select({
            modelName: qworxWorkshopOrders.modelName,
            shape: qworxWorkshopOrders.shape,
            dimensions: qworxWorkshopOrders.dimensions,
            priority: qworxWorkshopOrders.priority,
          })
          .from(qworxWorkshopOrders)
          .where(eq(qworxWorkshopOrders.id, targetTask.workshopOrderId!));
        if (!orderSummary) {
          res.status(409).json({ error: "الطلبية غير متاحة حالياً" });
          return;
        }
        result = {
          tasks: [
            projectWorkerStageTask(
              claimResult.task,
              projectStageOrderSummary(orderSummary),
            ),
          ],
        };
      } else {
        const taskBatch = targetTask.batchId
          ? eq(qworxTasks.batchId, targetTask.batchId)
          : eq(qworxTasks.id, targetTask.id);
        const claimed = await db.transaction(async (tx) => {
          const candidates = await tx
            .select()
            .from(qworxTasks)
            .where(
              and(
                taskBatch,
                eq(qworxTasks.workshopId, targetTask.workshopId),
                eq(qworxTasks.status, "available"),
                isNull(qworxTasks.workerId),
                isNull(qworxTasks.bookedFor),
              ),
            )
            .orderBy(asc(qworxTasks.unitNumber))
            .limit(units)
            .for("update");
          if (candidates.length < units) return [];
          return tx
            .update(qworxTasks)
            .set({
              workerId: userId,
              status: "inProgress",
              bookedFor: currentAlgiersDate(),
            })
            .where(
              and(
                inArray(
                  qworxTasks.id,
                  candidates.map((candidate) => candidate.id),
                ),
                eq(qworxTasks.status, "available"),
                isNull(qworxTasks.workerId),
                isNull(qworxTasks.bookedFor),
              ),
            )
            .returning();
        });
        if (claimed.length !== units) {
          res
            .status(409)
            .json({ error: "Requested work units are no longer available" });
          return;
        }
        result = { tasks: claimed };
      }
    } else if (action === "completeTask") {
      const taskId = text(data.taskId, 50);
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (profile?.role !== "worker") {
        res.status(403).json({ error: "Worker profile required" });
        return;
      }
      const [ownedTask] = await db
        .select()
        .from(qworxTasks)
        .where(
          and(
            eq(qworxTasks.id, taskId),
            eq(qworxTasks.workerId, userId),
            eq(qworxTasks.status, "inProgress"),
          ),
        );
      const [membership] = ownedTask
        ? await db
            .select()
            .from(qworxMemberships)
            .where(
              and(
                eq(qworxMemberships.workshopId, ownedTask.workshopId),
                eq(qworxMemberships.workerId, userId),
              ),
            )
        : [];
      if (ownedTask && !membership) {
        res.status(403).json({
          error: "Workshop membership is required to complete this work",
        });
        return;
      }
      const [linkedStageOrder] = ownedTask?.workshopOrderId
        ? await db
            .select({ stageKeys: qworxWorkshopOrders.stageKeys })
            .from(qworxWorkshopOrders)
            .where(eq(qworxWorkshopOrders.id, ownedTask.workshopOrderId))
        : [];
      if (linkedStageOrder?.stageKeys?.length) {
        const completion = await db.transaction(async (tx) => {
          const [taskToComplete] = await tx
            .select()
            .from(qworxTasks)
            .where(
              and(
                eq(qworxTasks.id, taskId),
                eq(qworxTasks.workerId, userId),
                eq(qworxTasks.status, "inProgress"),
              ),
            )
            .for("update");
          if (!taskToComplete?.workshopOrderId) return null;
          const [order] = await tx
            .select()
            .from(qworxWorkshopOrders)
            .where(eq(qworxWorkshopOrders.id, taskToComplete.workshopOrderId))
            .for("update");
          if (
            !order ||
            !order.stageKeys.length ||
            !order.stageKeys.includes(taskToComplete.stage)
          ) {
            return null;
          }
          const nextStageKey = nextSelectedStageKey(
            order.stageKeys,
            taskToComplete.stage,
          );
          const [nextTask] = nextStageKey
            ? await tx
                .select()
                .from(qworxTasks)
                .where(
                  and(
                    eq(qworxTasks.workshopOrderId, order.id),
                    eq(qworxTasks.stage, nextStageKey),
                    eq(qworxTasks.status, "waiting"),
                  ),
                )
                .for("update")
            : [];
          if (nextStageKey && !nextTask) return null;
          const [workshop] = await tx
            .select()
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, order.workshopId));
          if (!workshop) return null;
          const [worker] = await tx
            .select({ name: qworxProfiles.name })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, userId));
          const [settings] = await tx
            .select()
            .from(qworxWorkshopSettings)
            .where(eq(qworxWorkshopSettings.workshopId, order.workshopId));
          const stages = getWorkshopStages(settings, true);
          const completedStageLabel =
            stages.find((stage) => stage.key === taskToComplete.stage)?.label ??
            taskToComplete.stage;
          const nextStageLabel = nextStageKey
            ? stages.find((stage) => stage.key === nextStageKey)?.label ??
              nextStageKey
            : "";
          const [completedTask] = await tx
            .update(qworxTasks)
            .set({ status: "completed", completedAt: new Date() })
            .where(
              and(
                eq(qworxTasks.id, taskToComplete.id),
                eq(qworxTasks.workerId, userId),
                eq(qworxTasks.status, "inProgress"),
              ),
            )
            .returning();
          if (!completedTask) return null;
          if (nextStageKey && nextTask) {
            const [readyTask] = await tx
              .update(qworxTasks)
              .set({ status: "available" })
              .where(
                and(
                  eq(qworxTasks.id, nextTask.id),
                  eq(qworxTasks.status, "waiting"),
                ),
              )
              .returning({ id: qworxTasks.id });
            if (!readyTask) return null;
            await tx
              .update(qworxWorkshopOrders)
              .set({ status: "inProgress", updatedAt: new Date() })
              .where(eq(qworxWorkshopOrders.id, order.id));
            const stageMembers = await tx
              .select({
                workerId: qworxMemberships.workerId,
                workshopRoles: qworxMemberships.workshopRoles,
              })
              .from(qworxMemberships)
              .innerJoin(
                qworxProfiles,
                eq(qworxProfiles.id, qworxMemberships.workerId),
              )
              .where(
                and(
                  eq(qworxMemberships.workshopId, order.workshopId),
                  eq(qworxProfiles.role, "worker"),
                ),
              );
            const recipients = workerIdsForStage(stageMembers, nextStageKey);
            if (recipients.length) {
              await tx.insert(qworxNotifications).values(
                recipients.map((recipientId) => ({
                  recipientUserId: recipientId,
                  recipientRole: "worker",
                  actorName: workshop.name,
                  kind: "workshop_order",
                  title: stageReadyNotificationTitle(),
                  body: `${order.modelName} · ${order.shape} · ${nextStageLabel}`,
                  href: "/workshop-market",
                })),
              );
            }
          } else {
            await tx
              .select({ id: qworxWorkshops.id })
              .from(qworxWorkshops)
              .where(eq(qworxWorkshops.id, order.workshopId))
              .for("update");
            const completedQuantity = Number(order.quantity);
            const [finishedItem] = await tx
              .select()
              .from(qworxInventoryItems)
              .where(
                and(
                  eq(qworxInventoryItems.workshopId, order.workshopId),
                  eq(qworxInventoryItems.name, order.title),
                  eq(qworxInventoryItems.category, "منتجات جاهزة"),
                  eq(qworxInventoryItems.unit, order.productUnit),
                ),
              )
              .limit(1)
              .for("update");
            const [producedItem] = finishedItem
              ? await tx
                  .update(qworxInventoryItems)
                  .set({
                    quantity: sql`${qworxInventoryItems.quantity} + ${completedQuantity.toFixed(2)}`,
                  })
                  .where(eq(qworxInventoryItems.id, finishedItem.id))
                  .returning()
              : await tx
                  .insert(qworxInventoryItems)
                  .values({
                    workshopId: order.workshopId,
                    name: order.title,
                    category: "منتجات جاهزة",
                    quantity: completedQuantity.toFixed(2),
                    unit: order.productUnit,
                    minimumQuantity: "0",
                  })
                  .returning();
            await tx.insert(qworxInventoryMovements).values({
              workshopId: order.workshopId,
              itemId: producedItem.id,
              kind: "order_production",
              quantity: completedQuantity.toFixed(2),
              note: `إنتاج الطلبية «${order.title}»`,
              referenceType: "workshop_order",
              referenceId: `workshop-order:${order.id}:produced`,
            });
            await tx
              .update(qworxWorkshopOrders)
              .set({
                status: "completed",
                producedQuantity: completedQuantity.toFixed(2),
                updatedAt: new Date(),
              })
              .where(eq(qworxWorkshopOrders.id, order.id));
          }
          await tx.insert(qworxWorkshopOrderEvents).values({
            orderId: order.id,
            workshopId: order.workshopId,
            actorId: userId,
            actorName: worker?.name ?? "حرفي",
            status: nextStageKey ? "inProgress" : "completed",
            note: `انتهت مرحلة ${completedStageLabel}.`,
          });
          await tx.insert(qworxNotifications).values({
            recipientUserId: workshop.ownerId,
            recipientRole: "workshopOwner",
            actorName: worker?.name ?? "حرفي",
            kind: "task_completed",
            title: stageOwnerCompletionTitle(completedStageLabel, order.title),
            body: "تم تسجيل إنجاز المرحلة.",
            href: "/management/orders",
          });
          return {
            task: completedTask,
            orderSummary: projectStageOrderSummary(order),
          };
        });
        if (!completion) {
          res.status(409).json({ error: "تعذر تحديث المرحلة. أعد تحميل الصفحة." });
          return;
        }
        result = {
          task: projectWorkerStageTask(
            completion.task,
            completion.orderSummary,
          ),
        };
      } else {
        const [workshop] = ownedTask
          ? await db
              .select()
              .from(qworxWorkshops)
              .where(eq(qworxWorkshops.id, ownedTask.workshopId))
          : [];
        const [task] = await db
          .update(qworxTasks)
          .set({ status: "completed", completedAt: new Date() })
          .where(
            and(
              eq(qworxTasks.id, taskId),
              eq(qworxTasks.workerId, userId),
              eq(qworxTasks.status, "inProgress"),
            ),
          )
          .returning();
        if (!task) {
          res.status(404).json({ error: "Active task not found" });
          return;
        }
        if (workshop) {
          const [worker] = await db
            .select()
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, userId));
          const [ownerProfile] = await db
            .select({ role: qworxProfiles.role })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, workshop.ownerId));
          await db.insert(qworxNotifications).values({
            recipientUserId: workshop.ownerId,
            recipientRole:
              ownerProfile?.role === "sewing" ? "sewing" : "workshopOwner",
            actorName: worker?.name ?? "حرفي",
            kind: "task_completed",
            title: "تحديث في خط الإنتاج",
            body: `أكمل ${worker?.name ?? "الحرفي"} المرحلة في القطعة «${task.title}».`,
            href:
              ownerProfile?.role === "sewing" ? "/sewing" : "/management/orders",
          });
        }
        result = { task };
      }
    } else if (action === "publishPost") {
      const caption = text(data.caption, 1000);
      const mediaUrl = text(data.mediaUrl, 2000) || null;
      const mediaType = data.mediaType === "video" ? "video" : "photo";
      const isSponsored = data.isSponsored === true;
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (
        !profile ||
        (!caption && !mediaUrl) ||
        (mediaUrl && !mediaUrl.startsWith("/objects/"))
      ) {
        res
          .status(400)
          .json({ error: "A profile and valid post content are required" });
        return;
      }
      const [post] = await db
        .insert(qworxPosts)
        .values({
          workerId: userId,
          authorName:
            profile.role === "supplier"
              ? profile.storeName || profile.name
              : profile.name,
          authorRole: profile.role,
          authorSpecialties: profile.specialties,
          authorAvatarUrl: profile.avatarUrl,
          authorPhone: profile.phone,
          authorCity: profile.city,
          caption,
          mediaUrl,
          mediaType,
          isSponsored,
        })
        .returning();
      result = { post };
    } else if (action === "addPostComment") {
      const postId = text(data.postId, 36);
      const body = text(data.body, 1000);
      const mediaUrl = text(data.mediaUrl, 2000);
      const requestedMediaType = data.mediaType;
      const parentCommentId = text(data.parentCommentId, 36);
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          postId,
        )
      ) {
        res.status(400).json({ error: "Valid post ID required" });
        return;
      }
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const [post] = await db
        .select({
          id: qworxPosts.id,
          authorId: qworxPosts.workerId,
          authorRole: qworxPosts.authorRole,
        })
        .from(qworxPosts)
        .where(eq(qworxPosts.id, postId));
      const [parentComment] =
        parentCommentId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          parentCommentId,
        )
          ? await db
              .select({
                id: qworxPostComments.id,
                postId: qworxPostComments.postId,
                parentCommentId: qworxPostComments.parentCommentId,
              })
              .from(qworxPostComments)
              .where(eq(qworxPostComments.id, parentCommentId))
          : [];
      if (
        !profile ||
        (!body && !mediaUrl) ||
        (mediaUrl && !mediaUrl.startsWith("/objects/")) ||
        (mediaUrl &&
          requestedMediaType !== undefined &&
          requestedMediaType !== "image" &&
          requestedMediaType !== "audio") ||
        (parentCommentId &&
          (!parentComment ||
            parentComment.postId !== postId ||
            parentComment.parentCommentId)) ||
        !post
      ) {
        res
          .status(400)
          .json({ error: "Valid post and comment content required" });
        return;
      }
      const [comment] = await db
        .insert(qworxPostComments)
        .values({
          postId,
          userId,
          authorName: profile.name,
          authorAvatarUrl: profile.avatarUrl,
          body,
          mediaUrl: mediaUrl || null,
          mediaType: mediaUrl
            ? requestedMediaType === "audio"
              ? "audio"
              : "image"
            : null,
          parentCommentId: parentCommentId || null,
        })
        .returning();
      if (post.authorId !== userId) {
        await db.insert(qworxNotifications).values({
          recipientUserId: post.authorId,
          recipientRole: post.authorRole,
          actorName: profile.name,
          kind: "post_comment",
          title: "تعليق جديد على منشورك",
          body: body || "أرفق صورة في تعليق.",
          href: `/posts/${postId}`,
        });
      }
      result = { comment };
    } else if (action === "editPostComment" || action === "deletePostComment") {
      const commentId = text(data.commentId, 36);
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          commentId,
        )
      ) {
        res.status(400).json({ error: "Valid comment ID required" });
        return;
      }
      const [comment] = await db
        .select()
        .from(qworxPostComments)
        .where(eq(qworxPostComments.id, commentId));
      const [post] = comment
        ? await db
            .select({ workerId: qworxPosts.workerId })
            .from(qworxPosts)
            .where(eq(qworxPosts.id, comment.postId))
        : [];
      if (!comment || !post) {
        res.status(404).json({ error: "Comment not found" });
        return;
      }
      if (comment.userId !== userId && post.workerId !== userId) {
        res.status(403).json({
          error: "Only the commenter or post owner may manage this comment",
        });
        return;
      }
      if (action === "editPostComment") {
        const body = text(data.body, 1000);
        if (!body && !comment.mediaUrl) {
          res
            .status(400)
            .json({ error: "A comment must contain text or an image" });
          return;
        }
        const [updated] = await db
          .update(qworxPostComments)
          .set({ body })
          .where(eq(qworxPostComments.id, commentId))
          .returning();
        result = { comment: updated };
      } else {
        try {
          await deleteStoredObjectIfPresent(comment.mediaUrl);
          const replies = await db
            .select({ mediaUrl: qworxPostComments.mediaUrl })
            .from(qworxPostComments)
            .where(eq(qworxPostComments.parentCommentId, commentId));
          for (const reply of replies)
            await deleteStoredObjectIfPresent(reply.mediaUrl);
        } catch (error) {
          req.log.error(
            { error },
            "Failed to remove comment image from storage",
          );
          res.status(502).json({ error: "Could not remove comment image" });
          return;
        }
        await db
          .delete(qworxPostComments)
          .where(eq(qworxPostComments.id, commentId));
        result = { comment: { id: commentId } };
      }
    } else if (action === "togglePostCommentLike") {
      const commentId = text(data.commentId, 36);
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          commentId,
        )
      ) {
        res.status(400).json({ error: "Valid comment ID required" });
        return;
      }
      const [comment] = await db
        .select({ id: qworxPostComments.id })
        .from(qworxPostComments)
        .where(eq(qworxPostComments.id, commentId));
      if (!comment) {
        res.status(404).json({ error: "Comment not found" });
        return;
      }
      const liked = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(qworxPostCommentLikes)
          .where(
            and(
              eq(qworxPostCommentLikes.commentId, commentId),
              eq(qworxPostCommentLikes.userId, userId),
            ),
          );
        if (existing) {
          await tx
            .delete(qworxPostCommentLikes)
            .where(
              and(
                eq(qworxPostCommentLikes.commentId, commentId),
                eq(qworxPostCommentLikes.userId, userId),
              ),
            );
          return false;
        }
        await tx
          .insert(qworxPostCommentLikes)
          .values({ commentId, userId })
          .onConflictDoNothing();
        return true;
      });
      const [likes] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(qworxPostCommentLikes)
        .where(eq(qworxPostCommentLikes.commentId, commentId));
      result = { commentId, liked, likeCount: likes.count };
    } else if (
      action === "updatePost" ||
      action === "deletePost" ||
      action === "togglePostLike" ||
      action === "recordPostShare"
    ) {
      const postId = text(data.postId, 36);
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          postId,
        )
      ) {
        res.status(400).json({ error: "Valid post ID required" });
        return;
      }
      if (action === "updatePost") {
        const captionProvided = typeof data.caption === "string";
        const caption = captionProvided ? text(data.caption, 1000) : undefined;
        const mediaProvided = typeof data.mediaUrl === "string";
        const mediaUrl = mediaProvided ? text(data.mediaUrl, 2000) : undefined;
        const mediaType = data.mediaType === "video" ? "video" : "photo";
        if (
          (mediaProvided && (!mediaUrl || !mediaUrl.startsWith("/objects/"))) ||
          (!captionProvided && !mediaProvided)
        ) {
          res
            .status(400)
            .json({ error: "A valid caption or uploaded media is required" });
          return;
        }
        const [ownedPost] = await db
          .select()
          .from(qworxPosts)
          .where(
            and(eq(qworxPosts.id, postId), eq(qworxPosts.workerId, userId)),
          );
        if (!ownedPost) {
          res
            .status(404)
            .json({ error: "Post not found or not owned by user" });
          return;
        }
        if (
          !(captionProvided ? caption : ownedPost.caption) &&
          !(mediaProvided ? mediaUrl : ownedPost.mediaUrl)
        ) {
          res.status(400).json({ error: "A post must contain text or media" });
          return;
        }
        const update: Partial<typeof qworxPosts.$inferInsert> = {};
        if (caption !== undefined) update.caption = caption;
        if (mediaUrl !== undefined) {
          update.mediaUrl = mediaUrl;
          update.mediaType = mediaType;
        }
        const [post] = await db
          .update(qworxPosts)
          .set(update)
          .where(
            and(eq(qworxPosts.id, postId), eq(qworxPosts.workerId, userId)),
          )
          .returning();
        if (mediaUrl && ownedPost.mediaUrl && ownedPost.mediaUrl !== mediaUrl) {
          try {
            await deleteStoredObjectIfPresent(ownedPost.mediaUrl);
          } catch (error) {
            req.log.warn({ error }, "Failed to remove replaced post media");
          }
        }
        result = { post };
      } else if (action === "recordPostShare") {
        const [post] = await db
          .update(qworxPosts)
          .set({ shareCount: sql`${qworxPosts.shareCount} + 1` })
          .where(eq(qworxPosts.id, postId))
          .returning({ id: qworxPosts.id, shareCount: qworxPosts.shareCount });
        if (!post) {
          res.status(404).json({ error: "Post not found" });
          return;
        }
        result = { postId, shareCount: post.shareCount };
      } else if (action === "deletePost") {
        const mode = data.mode;
        const [ownedPost] = await db
          .select()
          .from(qworxPosts)
          .where(
            and(eq(qworxPosts.id, postId), eq(qworxPosts.workerId, userId)),
          );
        if (!ownedPost) {
          res
            .status(404)
            .json({ error: "Post not found or not owned by user" });
          return;
        }
        const deleteCommentImages = async () => {
          const comments = await db
            .select({ mediaUrl: qworxPostComments.mediaUrl })
            .from(qworxPostComments)
            .where(eq(qworxPostComments.postId, postId));
          for (const { mediaUrl } of comments) {
            try {
              await deleteStoredObjectIfPresent(mediaUrl);
            } catch (error) {
              req.log.error(
                { error },
                "Failed to remove comment image while deleting post",
              );
              res
                .status(502)
                .json({ error: "Could not remove a comment image" });
              return false;
            }
          }
          return true;
        };
        if (mode === "image" || mode === "text") {
          if (mode === "image" && !ownedPost.mediaUrl) {
            res.status(400).json({ error: "Post has no image" });
            return;
          }
          if (mode === "text" && !ownedPost.caption.trim()) {
            res.status(400).json({ error: "Post has no text" });
            return;
          }
          if (mode === "image") {
            try {
              await deleteStoredObjectIfPresent(ownedPost.mediaUrl);
            } catch (error) {
              req.log.error(
                { error },
                "Failed to remove post image from storage",
              );
              res.status(502).json({ error: "Could not remove stored image" });
              return;
            }
          }
          const deletesPost = !(mode === "image"
            ? ownedPost.caption.trim()
            : ownedPost.mediaUrl);
          if (deletesPost && !(await deleteCommentImages())) return;
          const [post] = deletesPost
            ? await db
                .delete(qworxPosts)
                .where(
                  and(
                    eq(qworxPosts.id, postId),
                    eq(qworxPosts.workerId, userId),
                  ),
                )
                .returning()
            : await db
                .update(qworxPosts)
                .set(
                  mode === "image"
                    ? { mediaUrl: null, mediaType: "photo" }
                    : { caption: "" },
                )
                .where(
                  and(
                    eq(qworxPosts.id, postId),
                    eq(qworxPosts.workerId, userId),
                  ),
                )
                .returning();
          if (!post) {
            res
              .status(404)
              .json({ error: "Post not found or not owned by user" });
            return;
          }
          result = { post };
          res.json(QworxActionResponse.parse({ ok: true, result }));
          return;
        }
        if (mode !== "all") {
          res
            .status(400)
            .json({ error: "Delete mode must be image, text, or all" });
          return;
        }
        try {
          await deleteStoredObjectIfPresent(ownedPost.mediaUrl);
        } catch (error) {
          req.log.error({ error }, "Failed to remove post image from storage");
          res.status(502).json({ error: "Could not remove stored image" });
          return;
        }
        if (!(await deleteCommentImages())) return;
        const [post] = await db
          .delete(qworxPosts)
          .where(
            and(eq(qworxPosts.id, postId), eq(qworxPosts.workerId, userId)),
          )
          .returning({ id: qworxPosts.id });
        if (!post) {
          res
            .status(404)
            .json({ error: "Post not found or not owned by user" });
          return;
        }
        result = { post };
      } else {
        const [post] = await db
          .select({ id: qworxPosts.id })
          .from(qworxPosts)
          .where(eq(qworxPosts.id, postId));
        if (!post) {
          res.status(404).json({ error: "Post not found" });
          return;
        }
        const liked = await db.transaction(async (tx) => {
          const [existing] = await tx
            .select()
            .from(qworxPostLikes)
            .where(
              and(
                eq(qworxPostLikes.postId, postId),
                eq(qworxPostLikes.userId, userId),
              ),
            );
          if (existing) {
            await tx
              .delete(qworxPostLikes)
              .where(
                and(
                  eq(qworxPostLikes.postId, postId),
                  eq(qworxPostLikes.userId, userId),
                ),
              );
            return false;
          }
          await tx
            .insert(qworxPostLikes)
            .values({ postId, userId })
            .onConflictDoNothing();
          return true;
        });
        const [likes] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(qworxPostLikes)
          .where(eq(qworxPostLikes.postId, postId));
        result = { postId, liked, likeCount: likes.count };
      }
    } else if (action === "reviewWorker") {
      const workshopId = text(data.workshopId, 50);
      const workerId = text(data.workerId, 100);
      const rating = Number(data.rating);
      const comment = text(data.comment, 1000);
      const [membership] = await db
        .select()
        .from(qworxMemberships)
        .where(
          and(
            eq(qworxMemberships.workshopId, workshopId),
            eq(qworxMemberships.workerId, workerId),
          ),
        );
      const [workshop] = await db
        .select()
        .from(qworxWorkshops)
        .where(eq(qworxWorkshops.ownerId, userId));
      if (
        !membership ||
        workshop?.id !== workshopId ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        res.status(400).json({
          error: "Only a workshop member may be reviewed by its owner",
        });
        return;
      }
      const [review] = await db
        .insert(qworxReviews)
        .values({ workshopId, workerId, reviewerId: userId, rating, comment })
        .returning();
      result = { review };
    } else if (action === "settlePayroll") {
      const workshop = await workforceWorkshopForOwner(userId);
      const workerId = text(data.workerId, 100);
      const periodKey = text(data.periodKey, 40);
      const settleAll = data.settleAll === true;
      const [membership] = workshop
        ? await db
            .select({ workerId: qworxMemberships.workerId })
            .from(qworxMemberships)
            .innerJoin(
              qworxProfiles,
              eq(qworxProfiles.id, qworxMemberships.workerId),
            )
            .where(
              and(
                eq(qworxMemberships.workshopId, workshop.id),
                eq(qworxMemberships.workerId, workerId),
                eq(qworxProfiles.role, "worker"),
              ),
            )
        : [];
      if (!workshop || !membership) {
        res.status(404).json({ error: "Workshop member not found" });
        return;
      }
      if (periodKey && settleAll) {
        res
          .status(400)
          .json({ error: "Choose a payroll period or settle all, not both" });
        return;
      }
      const [settings] = await db
        .select()
        .from(qworxWorkshopSettings)
        .where(eq(qworxWorkshopSettings.workshopId, workshop.id));
      const targetPeriodKey = settleAll
        ? null
        : periodKey || payrollPeriodFor(new Date(), settings)?.key || null;
      result = await db.transaction(async (tx) => {
        const eligible = await tx
          .select({
            id: qworxTasks.id,
            payDzd: qworxTasks.payDzd,
            completedAt: qworxTasks.completedAt,
          })
          .from(qworxTasks)
          .where(
            and(
              eq(qworxTasks.workshopId, workshop.id),
              eq(qworxTasks.workerId, workerId),
              eq(qworxTasks.status, "completed"),
              isNull(qworxTasks.settledAt),
            ),
          );
        const selectedIds = eligible
          .filter(
            (task) =>
              !targetPeriodKey ||
              (task.completedAt &&
                payrollPeriodFor(task.completedAt, settings)?.key ===
                  targetPeriodKey),
          )
          .map((task) => task.id);
        const settled = selectedIds.length
          ? await tx
              .update(qworxTasks)
              .set({ settledAt: new Date() })
              .where(
                and(
                  eq(qworxTasks.workshopId, workshop.id),
                  eq(qworxTasks.workerId, workerId),
                  eq(qworxTasks.status, "completed"),
                  isNull(qworxTasks.settledAt),
                  inArray(qworxTasks.id, selectedIds),
                ),
              )
              .returning({ payDzd: qworxTasks.payDzd })
          : [];
        const totalCents = settled.reduce(
          (sum, task) => sum + Math.round((task.payDzd + Number.EPSILON) * 100),
          0,
        );
        const totalDzd = totalCents / 100;
        if (totalDzd > 0) {
          await tx.insert(qworxWorkshopMoneyMovements).values({
            workshopId: workshop.id,
            kind: "expense",
            amount: totalDzd.toFixed(2),
            reason: targetPeriodKey
              ? `تسوية أجور ${targetPeriodKey}`
              : "تسوية أجور جميع الفترات",
            movementDate: currentAlgiersDate(),
            sourceType: "payroll",
          });
        }
        return { settledCount: settled.length, totalDzd };
      });
    } else if (action === "createWorkshopDebt") {
      const workshop = await workshopForOwner(userId);
      const counterpartyName = text(data.counterpartyName, 120);
      const counterpartyType = text(data.counterpartyType, 20);
      const direction = text(data.direction, 20);
      const amount = Number(data.amount);
      const paidAmount = Number(data.paidAmount ?? 0);
      const dueDate = data.dueDate;
      const note = text(data.note, 250);
      if (
        !workshop ||
        !counterpartyName ||
        !["supplier", "customer", "worker"].includes(counterpartyType) ||
        !["payable", "receivable"].includes(direction) ||
        !isValidMoney(amount) ||
        !isValidMoney(paidAmount, true) ||
        paidAmount > amount ||
        !isDateOnly(dueDate)
      ) {
        res
          .status(400)
          .json({ error: "Valid workshop debt details are required" });
        return;
      }
      const debt = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(qworxWorkshopDebts)
          .values({
            workshopId: workshop.id,
            counterpartyName,
            counterpartyType,
            direction,
            amount: amount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            dueDate,
            note,
          })
          .returning();
        if (paidAmount > 0) {
          await tx.insert(qworxWorkshopMoneyMovements).values({
            workshopId: workshop.id,
            kind: direction === "receivable" ? "income" : "expense",
            amount: paidAmount.toFixed(2),
            reason: `دفعة أولى من حساب ${counterpartyName}`,
            movementDate: currentAlgiersDate(),
            sourceType: "debt_initial",
            sourceId: created.id,
          });
        }
        return created;
      });
      result = { debt };
    } else if (action === "addWorkshopDebtPayment") {
      const workshop = await workshopForOwner(userId);
      const debtId = text(data.debtId, 50);
      const amount = Number(data.amount);
      if (!workshop || !debtId || !isValidMoney(amount)) {
        res
          .status(400)
          .json({ error: "Valid workshop debt payment is required" });
        return;
      }
      const payment = await db.transaction(async (tx) => {
        const [reference] = await tx
          .select({
            supplierDebtId: qworxWorkshopDebts.supplierDebtId,
            invoiceId: qworxWorkshopDebts.invoiceId,
          })
          .from(qworxWorkshopDebts)
          .where(
            and(
              eq(qworxWorkshopDebts.id, debtId),
              eq(qworxWorkshopDebts.workshopId, workshop.id),
            ),
          );
        if (!reference) return null;
        const [invoice] = reference.invoiceId
          ? await tx
              .select()
              .from(qworxSupplierInvoices)
              .where(eq(qworxSupplierInvoices.id, reference.invoiceId))
              .for("update")
          : [];
        const [supplierDebt] = reference.supplierDebtId
          ? await tx
              .select()
              .from(qworxSupplierDebts)
              .where(
                and(
                  eq(qworxSupplierDebts.id, reference.supplierDebtId),
                  eq(qworxSupplierDebts.workshopId, workshop.id),
                ),
              )
              .for("update")
          : [];
        if (reference.supplierDebtId && !supplierDebt) return null;
        const [debt] = await tx
          .select()
          .from(qworxWorkshopDebts)
          .where(
            and(
              eq(qworxWorkshopDebts.id, debtId),
              eq(qworxWorkshopDebts.workshopId, workshop.id),
            ),
          )
          .for("update");
        if (!debt) return null;
        const remaining = Number(debt.amount) - Number(debt.paidAmount);
        if (
          amount > remaining ||
          (supplierDebt &&
            amount >
              Number(supplierDebt.amount) - Number(supplierDebt.paidAmount)) ||
          (invoice &&
            amount > Number(invoice.totalAmount) - Number(invoice.paidAmount))
        )
          return null;
        const paidAmount = Number(debt.paidAmount) + amount;
        const [updated] = await tx
          .update(qworxWorkshopDebts)
          .set({
            paidAmount: paidAmount.toFixed(2),
          })
          .where(eq(qworxWorkshopDebts.id, debt.id))
          .returning();
        if (supplierDebt) {
          await tx
            .update(qworxSupplierDebts)
            .set({
              paidAmount: (Number(supplierDebt.paidAmount) + amount).toFixed(2),
            })
            .where(eq(qworxSupplierDebts.id, supplierDebt.id));
          await tx.insert(qworxSupplierMoneyMovements).values({
            supplierId: supplierDebt.supplierId,
            kind: "income",
            amount: amount.toFixed(2),
            reason: `دفعة من ورشة ${workshop.name}`,
            referenceType: "workshop_debt_payment",
            referenceId: supplierDebt.id,
          });
        }
        if (invoice) {
          await tx
            .update(qworxSupplierInvoices)
            .set({
              paidAmount: (Number(invoice.paidAmount) + amount).toFixed(2),
              updatedAt: new Date(),
            })
            .where(eq(qworxSupplierInvoices.id, invoice.id));
        }
        await tx.insert(qworxWorkshopMoneyMovements).values({
          workshopId: workshop.id,
          kind: debt.direction === "receivable" ? "income" : "expense",
          amount: amount.toFixed(2),
          reason: `دفعة دين · ${debt.counterpartyName}`,
          movementDate: currentAlgiersDate(),
          sourceType: "debt_payment",
          sourceId: debt.id,
        });
        return { debt: updated, paymentAmount: amount.toFixed(2) };
      });
      if (!payment) {
        res.status(400).json({
          error: "Debt not found or payment exceeds the remaining balance",
        });
        return;
      }
      result = payment;
    } else if (action === "createWorkshopSale") {
      const workshop = await workshopForOwner(userId);
      const buyerName = text(data.buyerName, 120);
      const productType = text(data.productType, 120);
      const totalAmount = Number(data.totalAmount);
      const paymentStatus = text(data.paymentStatus, 20);
      const paidAmount =
        paymentStatus === "paid"
          ? totalAmount
          : paymentStatus === "deposit"
            ? Number(data.paidAmount)
            : 0;
      const saleDate = text(data.saleDate, 10) || currentAlgiersDate();
      const note = text(data.note, 250);
      if (
        !workshop ||
        !buyerName ||
        !productType ||
        !isValidMoney(totalAmount) ||
        !["paid", "deposit", "credit"].includes(paymentStatus) ||
        !isValidMoney(paidAmount, true) ||
        paidAmount > totalAmount ||
        (paymentStatus === "deposit" &&
          (paidAmount <= 0 || paidAmount >= totalAmount)) ||
        (paymentStatus === "credit" && paidAmount !== 0) ||
        !isDateOnly(saleDate)
      ) {
        res
          .status(400)
          .json({ error: "Valid workshop sale details are required" });
        return;
      }
      const sale = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(qworxWorkshopSales)
          .values({
            workshopId: workshop.id,
            buyerName,
            productType,
            totalAmount: totalAmount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            paymentStatus,
            saleDate,
            note,
          })
          .returning();
        if (paidAmount > 0) {
          await tx.insert(qworxWorkshopMoneyMovements).values({
            workshopId: workshop.id,
            kind: "income",
            amount: paidAmount.toFixed(2),
            reason: `مبيعات · ${productType} · ${buyerName}`,
            movementDate: saleDate,
            sourceType: "sale_payment",
            sourceId: created.id,
          });
        }
        return created;
      });
      result = { sale };
    } else if (action === "createWorkshopMoneyMovement") {
      const workshop = await workshopForOwner(userId);
      const kind = text(data.kind, 20);
      const amount = Number(data.amount);
      const reason = text(data.reason, 200);
      const movementDate = text(data.movementDate, 10) || currentAlgiersDate();
      if (
        !workshop ||
        !["income", "expense"].includes(kind) ||
        !isValidMoney(amount) ||
        !reason ||
        !isDateOnly(movementDate)
      ) {
        res.status(400).json({
          error: "Valid workshop money movement details are required",
        });
        return;
      }
      const [movement] = await db
        .insert(qworxWorkshopMoneyMovements)
        .values({
          workshopId: workshop.id,
          kind,
          amount: amount.toFixed(2),
          reason,
          movementDate,
          sourceType: "manual",
        })
        .returning();
      result = { movement };
    } else if (action === "saveWorkshopModel") {
      const workshop = await workshopForOwner(userId);
      const modelId = text(data.modelId, 50);
      const requestedSalonId = text(data.salonId, 50);
      const name = text(data.salonName, 80) || text(data.name, 80) || null;
      const suppliedVariantName = text(data.variantName, 80);
      const sofaType = text(data.sofaType, 80);
      const category = text(data.category, 80);
      const suppliedType = text(data.type, 32);
      const typeMap: Record<string, string> = {
        "7-seat": "seven_seats",
        "6-seat": "six_seats",
        "7 مقاعد": "seven_seats",
        "6 مقاعد": "six_seats",
        L: "corner_l",
        U: "corner_u",
        "زاوية L": "corner_l",
        "زاوية U": "corner_u",
      };
      const referenceType = [
        "seven_seats",
        "six_seats",
        "corner_l",
        "corner_u",
        "other",
      ].includes(suppliedType)
        ? suppliedType
        : [
              "seven_seats",
              "six_seats",
              "corner_l",
              "corner_u",
              "other",
            ].includes(sofaType)
          ? sofaType
          : (typeMap[sofaType] ?? "other");
      const typeLabel =
        text(data.typeLabel, 80) ||
        (referenceType === "other"
          ? category || (sofaType !== "other" ? sofaType : "")
          : "");
      const standardLengthCm =
        data.standardLengthCm == null || data.standardLengthCm === ""
          ? null
          : Number(data.standardLengthCm);
      const standardWidthCm =
        data.standardWidthCm == null || data.standardWidthCm === ""
          ? null
          : Number(data.standardWidthCm);
      const seatCount =
        data.seatCount == null || data.seatCount === ""
          ? null
          : Number(data.seatCount);
      const variantName =
        suppliedVariantName ||
        [
          typeLabel || sofaType || "عادي",
          seatCount === null ? "" : `${seatCount} مقاعد`,
        ]
          .filter(Boolean)
          .join(" · ");
      const woodQuantity = Number(data.woodQuantity);
      const fabricQuantity = Number(data.fabricQuantity);
      const foamQuantity = Number(data.foamQuantity);
      const glueQuantity = Number(data.glueQuantity);
      const agrafesQuantity = Number(data.agrafesQuantity);
      const laborCost = Number(data.laborCost);
      const salePrice =
        data.salePrice == null || data.salePrice === ""
          ? null
          : Number(data.salePrice);
      const componentsInput = Array.isArray(data.components)
        ? data.components
        : [];
      const stagePricesInput = Array.isArray(data.stagePrices)
        ? data.stagePrices
        : null;
      const materialItemsInput = Array.isArray(data.materialItems)
        ? data.materialItems
        : null;
      const materialItems =
        materialItemsInput?.map((entry) => {
          const item =
            entry && typeof entry === "object"
              ? (entry as Record<string, unknown>)
              : {};
          return {
            materialId: text(item.materialId, 50),
            quantity: Number(item.quantity),
          };
        }) ?? null;
      const components = componentsInput.map((entry) => {
        const component =
          entry && typeof entry === "object"
            ? (entry as Record<string, unknown>)
            : {};
        const materialUseInput = Array.isArray(component.materialUse)
          ? component.materialUse
          : [];
        return {
          id: text(component.id, 80),
          name: text(component.name, 80),
          defaultQuantity: Number(component.defaultQuantity),
          length:
            component.length == null || component.length === ""
              ? null
              : Number(component.length),
          lengthUnit: text(component.lengthUnit, 16),
          laborCost: Number(component.laborCost),
          materialUse: materialUseInput.map((use) => {
            const item =
              use && typeof use === "object"
                ? (use as Record<string, unknown>)
                : {};
              const unitCost =
                item.unitCost == null || item.unitCost === ""
                  ? undefined
                  : Number(item.unitCost);
              const inventoryItemId =
                item.inventoryItemId == null || item.inventoryItemId === ""
                  ? null
                  : text(item.inventoryItemId, 50);
            return {
              materialKey: text(item.materialKey, 80),
                label: text(item.label, 100) || undefined,
              quantity: Number(item.quantity),
              unit: text(item.unit, 24),
              scaleWithLength:
                typeof item.scaleWithLength === "boolean"
                  ? item.scaleWithLength
                  : undefined,
                ...(unitCost === undefined ? {} : { unitCost }),
                ...(inventoryItemId ? { inventoryItemId } : {}),
            };
          }),
        };
      });
      const stagePrices =
        stagePricesInput?.map((entry) => {
          const item =
            entry && typeof entry === "object"
              ? (entry as Record<string, unknown>)
              : {};
          return {
            stageKey: text(item.stageKey, 48),
            basis: item.basis,
            priceDzd: Number(item.priceDzd),
          };
        }) ?? null;
      const materialQuantities = [
        woodQuantity,
        fabricQuantity,
        foamQuantity,
        glueQuantity,
        agrafesQuantity,
      ];
      if (
        !workshop ||
        !sofaType ||
        (requestedSalonId && !isUuid(requestedSalonId)) ||
        (!modelId && !requestedSalonId && !name) ||
        (standardLengthCm !== null &&
          (!Number.isInteger(standardLengthCm) ||
            standardLengthCm < 1 ||
            standardLengthCm > 5000)) ||
        (standardWidthCm !== null &&
          (!Number.isInteger(standardWidthCm) ||
            standardWidthCm < 1 ||
            standardWidthCm > 5000)) ||
        (seatCount !== null &&
          (!Number.isSafeInteger(seatCount) || seatCount < 1)) ||
        (referenceType === "other" && !typeLabel) ||
        materialQuantities.some((quantity) => !isValidMoney(quantity, true)) ||
        !isValidMoney(laborCost, true) ||
        (salePrice !== null && !isValidMoney(salePrice, true)) ||
        components.length > 100 ||
        (materialItems !== null &&
          (materialItems.length > 100 ||
            new Set(materialItems.map((item) => item.materialId)).size !==
              materialItems.length ||
            materialItems.some(
              (item) =>
                !isUuid(item.materialId) ||
                !isValidMoney(item.quantity, true) ||
                item.quantity <= 0,
            ))) ||
        (data.stagePrices !== undefined &&
          (!Array.isArray(data.stagePrices) ||
            stagePrices === null ||
            stagePrices.length > 20 ||
            new Set(stagePrices.map((item) => item.stageKey)).size !==
              stagePrices.length ||
            stagePrices.some(
              (item) =>
                !item.stageKey ||
                !isPricingBasis(item.basis) ||
                !isValidMoney(item.priceDzd, true),
            ))) ||
        components.some(
          (component) =>
            !component.id ||
            !component.name ||
            !Number.isInteger(component.defaultQuantity) ||
            component.defaultQuantity < 1 ||
            component.defaultQuantity > 1000 ||
            (component.length !== null &&
              (!isValidMoney(component.length, true) ||
                component.length <= 0 ||
                component.length > 100_000)) ||
            !["cm", "meter"].includes(component.lengthUnit) ||
            !isValidMoney(component.laborCost, true) ||
            component.materialUse.length > 100 ||
            component.materialUse.some(
              (use) =>
                !use.materialKey ||
                !isValidWorkshopUnit(use.unit) ||
                !isValidMoney(use.quantity, true) ||
                (use.unitCost !== undefined &&
                  !isValidMoney(use.unitCost, true)) ||
                (use.inventoryItemId !== undefined &&
                  !isUuid(use.inventoryItemId)) ||
                (use.scaleWithLength !== undefined &&
                  typeof use.scaleWithLength !== "boolean"),
            ),
        )
      ) {
        res.status(400).json({
          error: "Valid workshop model and consumption details are required",
        });
        return;
      }
      if (materialItems) {
        const inventoryItems = materialItems.length
          ? await db
          .select({ id: qworxInventoryItems.id })
          .from(qworxInventoryItems)
          .where(
            and(
              eq(qworxInventoryItems.workshopId, workshop.id),
              inArray(
                qworxInventoryItems.id,
                materialItems.map((item) => item.materialId),
              ),
            ),
          )
          : [];
        if (inventoryItems.length !== materialItems.length) {
          res.status(400).json({
            error: "Workshop model materials must belong to its workshop",
          });
          return;
        }
      }
      const linkedComponentIds = [
        ...new Set(
          components.flatMap((component) =>
            component.materialUse.flatMap((use) =>
              use.inventoryItemId ? [use.inventoryItemId] : [],
            ),
          ),
        ),
      ];
      const linkedComponentItems = linkedComponentIds.length
        ? await db
            .select({ id: qworxInventoryItems.id, unit: qworxInventoryItems.unit })
            .from(qworxInventoryItems)
            .where(
              and(
                eq(qworxInventoryItems.workshopId, workshop!.id),
                inArray(qworxInventoryItems.id, linkedComponentIds),
              ),
            )
        : [];
      const linkedComponentItemsById = new Map(
        linkedComponentItems.map((item) => [item.id, item]),
      );
      if (
        linkedComponentItems.length !== linkedComponentIds.length ||
        components.some((component) =>
          component.materialUse.some(
            (use) =>
              use.inventoryItemId &&
              linkedComponentItemsById.get(use.inventoryItemId)?.unit !==
                use.unit,
          ),
        )
      ) {
        res.status(400).json({
          error: "Linked workshop model materials must match workshop inventory",
        });
        return;
      }

      const values = {
        name,
        type: referenceType,
        typeLabel,
        sofaType,
        category,
        standardLengthCm,
        standardWidthCm,
        seatCount,
        woodQuantity: woodQuantity.toFixed(2),
        fabricQuantity: fabricQuantity.toFixed(2),
        foamQuantity: foamQuantity.toFixed(2),
        glueQuantity: glueQuantity.toFixed(2),
        agrafesQuantity: agrafesQuantity.toFixed(2),
        laborCost: laborCost.toFixed(2),
        salePrice: salePrice === null ? null : salePrice.toFixed(2),
        components:
          components as typeof qworxWorkshopModels.$inferInsert.components,
        updatedAt: new Date(),
      };

      if (modelId) {
        if (!isUuid(modelId)) {
          res.status(404).json({ error: "Workshop model not found" });
          return;
        }
        const model = await db.transaction(async (tx) => {
          const [current] = await tx
            .select()
            .from(qworxWorkshopModels)
            .where(
              and(
                eq(qworxWorkshopModels.id, modelId),
                eq(qworxWorkshopModels.workshopId, workshop.id),
              ),
            );
          if (!current) return null;

          let targetSalonId = current.salonId;
          if (requestedSalonId) {
            if (current.salonId && current.salonId !== requestedSalonId) {
              return null;
            }
            let [salon] = await tx
              .select()
              .from(qworxWorkshopSalons)
              .where(
                and(
                  eq(qworxWorkshopSalons.id, requestedSalonId),
                  eq(qworxWorkshopSalons.workshopId, workshop.id),
                ),
              );
            if (!salon && requestedSalonId === current.id && !current.salonId) {
              [salon] = await tx
                .insert(qworxWorkshopSalons)
                .values({
                  id: current.id,
                  workshopId: workshop.id,
                  name: name || current.name || "صالون بلا اسم",
                })
                .returning();
              await tx
                .update(qworxWorkshopModels)
                .set({
                  salonId: current.id,
                  variantName:
                    current.variantName ||
                    current.typeLabel ||
                    current.sofaType ||
                    "نوع الصالون",
                })
                .where(eq(qworxWorkshopModels.id, current.id));
            }
            if (!salon) return null;
            targetSalonId = salon.id;
            if (name) {
              await tx
                .update(qworxWorkshopSalons)
                .set({ name, updatedAt: new Date() })
                .where(eq(qworxWorkshopSalons.id, salon.id));
            }
          }
          const [saved] = await tx
            .update(qworxWorkshopModels)
            .set({
              ...values,
              salonId: targetSalonId,
              variantName: targetSalonId ? variantName : current.variantName,
            })
            .where(
              and(
                eq(qworxWorkshopModels.id, modelId),
                eq(qworxWorkshopModels.workshopId, workshop.id),
              ),
            )
            .returning();
          if (!saved) return null;
          if (materialItems !== null) {
            await tx
              .delete(qworxWorkshopModelItems)
              .where(eq(qworxWorkshopModelItems.modelId, saved.id));
            if (materialItems.length) {
              await tx.insert(qworxWorkshopModelItems).values(
                materialItems.map((item) => ({
                  modelId: saved.id,
                  materialId: item.materialId,
                  quantity: item.quantity.toFixed(4),
                })),
              );
            }
          }
          if (stagePrices !== null) {
            for (const price of stagePrices) {
              await tx
                .insert(qworxWorkshopModelStagePrices)
                .values({
                  modelId: saved.id,
                  stageKey: price.stageKey,
                  basis: price.basis as string,
                  priceDzd: price.priceDzd,
                  updatedAt: new Date(),
                })
                .onConflictDoUpdate({
                  target: [
                    qworxWorkshopModelStagePrices.modelId,
                    qworxWorkshopModelStagePrices.stageKey,
                  ],
                  set: {
                    basis: price.basis as string,
                    priceDzd: price.priceDzd,
                    updatedAt: new Date(),
                  },
                });
            }
          }
          return saved;
        });
        if (!model) {
          res.status(404).json({ error: "Workshop model not found" });
          return;
        }
        result = { model };
      } else {
        const model = await db.transaction(async (tx) => {
          let salonId: string | null = null;
          if (requestedSalonId) {
            if (requestedSalonId !== "" && !isUuid(requestedSalonId)) return null;
            let [salon] = await tx
              .select()
              .from(qworxWorkshopSalons)
              .where(
                and(
                  eq(qworxWorkshopSalons.id, requestedSalonId),
                  eq(qworxWorkshopSalons.workshopId, workshop.id),
                ),
              );
            if (!salon) {
              const [legacy] = await tx
                .select()
                .from(qworxWorkshopModels)
                .where(
                  and(
                    eq(qworxWorkshopModels.id, requestedSalonId),
                    eq(qworxWorkshopModels.workshopId, workshop.id),
                    isNull(qworxWorkshopModels.salonId),
                  ),
                );
              if (!legacy) return null;
              [salon] = await tx
                .insert(qworxWorkshopSalons)
                .values({
                  id: legacy.id,
                  workshopId: workshop.id,
                  name: name || legacy.name || "صالون بلا اسم",
                })
                .returning();
              await tx
                .update(qworxWorkshopModels)
                .set({
                  salonId: legacy.id,
                  variantName:
                    legacy.variantName ||
                    legacy.typeLabel ||
                    legacy.sofaType ||
                    "نوع الصالون",
                })
                .where(eq(qworxWorkshopModels.id, legacy.id));
            }
            salonId = salon.id;
            if (name) {
              await tx
                .update(qworxWorkshopSalons)
                .set({ name, updatedAt: new Date() })
                .where(eq(qworxWorkshopSalons.id, salon.id));
            }
          } else {
            if (!name) return null;
            const [salon] = await tx
              .insert(qworxWorkshopSalons)
              .values({ workshopId: workshop.id, name })
              .returning();
            salonId = salon.id;
          }
          const [saved] = await tx
            .insert(qworxWorkshopModels)
            .values({
              workshopId: workshop.id,
              salonId,
              variantName,
              ...values,
            })
            .returning();
          if (materialItems?.length) {
            await tx.insert(qworxWorkshopModelItems).values(
              materialItems.map((item) => ({
                modelId: saved.id,
                materialId: item.materialId,
                quantity: item.quantity.toFixed(4),
              })),
            );
          }
          if (stagePrices !== null) {
            for (const price of stagePrices) {
              await tx
                .insert(qworxWorkshopModelStagePrices)
                .values({
                  modelId: saved.id,
                  stageKey: price.stageKey,
                  basis: price.basis as string,
                  priceDzd: price.priceDzd,
                  updatedAt: new Date(),
                })
                .onConflictDoUpdate({
                  target: [
                    qworxWorkshopModelStagePrices.modelId,
                    qworxWorkshopModelStagePrices.stageKey,
                  ],
                  set: {
                    basis: price.basis as string,
                    priceDzd: price.priceDzd,
                    updatedAt: new Date(),
                  },
                });
            }
          }
          return saved;
        });
        result = { model };
      }
    } else if (action === "deleteWorkshopModel") {
      const workshop = await workshopForOwner(userId);
      const modelId = text(data.modelId, 50);
      const model =
        workshop && isUuid(modelId)
          ? await db.transaction(async (tx) => {
              const [current] = await tx
                .select()
                .from(qworxWorkshopModels)
                .where(
                  and(
                    eq(qworxWorkshopModels.id, modelId),
                    eq(qworxWorkshopModels.workshopId, workshop.id),
                  ),
                );
              if (!current) return null;
              if (!current.salonId) {
                await tx
                  .insert(qworxWorkshopSalons)
                  .values({
                    id: current.id,
                    workshopId: workshop.id,
                    name: current.name || "صالون بلا اسم",
                  })
                  .onConflictDoNothing();
              }
              const [deleted] = await tx
                .delete(qworxWorkshopModels)
                .where(eq(qworxWorkshopModels.id, current.id))
                .returning();
              return deleted ?? null;
            })
          : null;
      if (!model) {
        res.status(404).json({ error: "Workshop model not found" });
        return;
      }
      result = { model };
    } else if (action === "deleteWorkshopSalon") {
      const workshop = await workshopForOwner(userId);
      const salonId = text(data.salonId, 50);
      if (!workshop || !isUuid(salonId)) {
        res.status(400).json({ error: "Valid workshop salon is required" });
        return;
      }
      const deleted = await db.transaction(async (tx) => {
        const [salon] = await tx
          .delete(qworxWorkshopSalons)
          .where(
            and(
              eq(qworxWorkshopSalons.id, salonId),
              eq(qworxWorkshopSalons.workshopId, workshop.id),
            ),
          )
          .returning();
        if (salon) return { salon, legacy: false };
        const [legacyModel] = await tx
          .delete(qworxWorkshopModels)
          .where(
            and(
              eq(qworxWorkshopModels.id, salonId),
              eq(qworxWorkshopModels.workshopId, workshop.id),
              isNull(qworxWorkshopModels.salonId),
            ),
          )
          .returning();
        return legacyModel
          ? { salon: { id: salonId, name: legacyModel.name }, legacy: true }
          : null;
      });
      if (!deleted) {
        res.status(404).json({ error: "Workshop salon not found" });
        return;
      }
      result = { salon: deleted.salon, legacy: deleted.legacy };
    } else if (action === "saveWorkshopMaterialCost") {
      const workshop = await workshopForOwner(userId);
      const materialKey = text(data.materialKey, 80);
      const label = text(data.label, 100) || materialKey;
      const unit = text(data.unit, 20);
      const unitCost = Number(data.unitCost);
      const inventoryItemId = text(data.inventoryItemId, 50) || null;
      const [inventoryItem] =
        workshop && inventoryItemId && isUuid(inventoryItemId)
          ? await db
              .select()
              .from(qworxInventoryItems)
              .where(
                and(
                  eq(qworxInventoryItems.id, inventoryItemId),
                  eq(qworxInventoryItems.workshopId, workshop.id),
                ),
              )
          : [];
      if (
        !workshop ||
        !materialKey ||
        !label ||
        !isValidWorkshopUnit(unit) ||
        !isValidMoney(unitCost, true) ||
        (inventoryItemId &&
          (!isUuid(inventoryItemId) ||
            !inventoryItem ||
            inventoryItem.unit !== unit))
      ) {
        res.status(400).json({
          error: "Valid workshop material pricing details are required",
        });
        return;
      }
      const [materialCost] = await db
        .insert(qworxWorkshopMaterialCosts)
        .values({
          workshopId: workshop.id,
          materialKey,
          label,
          unit,
          unitCost: unitCost.toFixed(4),
          inventoryItemId,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            qworxWorkshopMaterialCosts.workshopId,
            qworxWorkshopMaterialCosts.materialKey,
          ],
          set: {
            label,
            unit,
            unitCost: unitCost.toFixed(4),
            inventoryItemId,
            updatedAt: new Date(),
          },
        })
        .returning();
      result = { materialCost };
    } else if (action === "addInventoryItem") {
      const workshop = await workshopForOwner(userId);
      const name = text(data.name, 100);
      const category = text(data.category, 40);
      const unit = text(data.unit, 20);
      const quantity = Number(data.quantity);
      const minimumQuantity = Number(data.minimumQuantity);
      if (
        !workshop ||
        !name ||
        !["fabric", "foam", "wood", "accessories"].includes(category) ||
        ![
          "meter",
          "board",
          "box",
          "bag",
          "liter",
          "roll",
          "piece",
          "kg",
        ].includes(unit) ||
        !Number.isFinite(quantity) ||
        quantity < 0 ||
        !Number.isFinite(minimumQuantity) ||
        minimumQuantity < 0
      ) {
        res
          .status(400)
          .json({ error: "Valid workshop inventory details are required" });
        return;
      }
      const [item] = await db
        .insert(qworxInventoryItems)
        .values({
          workshopId: workshop.id,
          name,
          category,
          unit,
          quantity: quantity.toFixed(2),
          minimumQuantity: minimumQuantity.toFixed(2),
        })
        .returning();
      if (quantity > 0) {
        await db.insert(qworxInventoryMovements).values({
          workshopId: workshop.id,
          itemId: item.id,
          kind: "initial",
          quantity: quantity.toFixed(2),
          note: "الرصيد الافتتاحي",
        });
      }
      if (quantity <= minimumQuantity) {
        await db.insert(qworxNotifications).values({
          recipientUserId: userId,
          recipientRole: "workshopOwner",
          actorName: workshop.name,
          kind: "low_inventory",
          title: "مخزون منخفض",
          body: `المادة «${name}» وصلت إلى حد التنبيه.`,
          href: "/management/inventory",
        });
      }
      result = { item };
    } else if (action === "adjustInventory") {
      const workshop = await workshopForOwner(userId);
      const itemId = text(data.itemId, 50);
      const kind = data.kind === "consumption" ? "consumption" : "manual";
      const amount = Number(data.quantity);
      const note = text(data.note, 200);
      const [current] =
        workshop && Number.isFinite(amount) && amount > 0
          ? await db
              .select()
              .from(qworxInventoryItems)
              .where(
                and(
                  eq(qworxInventoryItems.id, itemId),
                  eq(qworxInventoryItems.workshopId, workshop.id),
                ),
              )
          : [];
      if (!workshop || !current || !Number.isFinite(amount) || amount <= 0) {
        res
          .status(404)
          .json({ error: "Inventory item not found or quantity is invalid" });
        return;
      }
      const delta = kind === "consumption" ? -amount : amount;
      const [item] = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(qworxInventoryItems)
          .set({
            quantity: sql`${qworxInventoryItems.quantity} + ${delta}`,
          })
          .where(
            and(
              eq(qworxInventoryItems.id, itemId),
              eq(qworxInventoryItems.workshopId, workshop.id),
              sql`${qworxInventoryItems.quantity} + ${delta} >= 0`,
            ),
          )
          .returning();
        if (!updated) return [];
        await tx.insert(qworxInventoryMovements).values({
          workshopId: workshop.id,
          itemId,
          kind,
          quantity: amount.toFixed(2),
          note,
        });
        if (
          Number(current.quantity) > Number(current.minimumQuantity) &&
          Number(updated.quantity) <= Number(updated.minimumQuantity)
        ) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: userId,
            recipientRole: "workshopOwner",
            actorName: workshop.name,
            kind: "low_inventory",
            title: "مخزون منخفض",
            body: `المادة «${updated.name}» وصلت إلى حد التنبيه.`,
            href: "/management/inventory",
          });
        }
        return [updated];
      });
      if (!item) {
        res.status(400).json({ error: "Insufficient inventory quantity" });
        return;
      }
      result = { item };
    } else if (action === "createPurchaseOrder") {
      const workshop = await workshopForOwner(userId);
      const offerId = text(data.offerId, 50);
      const itemId = text(data.itemId, 50);
      const quantity = Number(data.quantity);
      const [item] =
        workshop && itemId
          ? await db
              .select()
              .from(qworxInventoryItems)
              .where(
                and(
                  eq(qworxInventoryItems.id, itemId),
                  eq(qworxInventoryItems.workshopId, workshop.id),
                ),
              )
          : [];
      if (
        !workshop ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        (itemId && !item)
      ) {
        res
          .status(400)
          .json({ error: "Valid supplier offer and quantity are required" });
        return;
      }
      const creation = await db.transaction(async (tx) => {
        const [offer] = await tx
          .select()
          .from(qworxSupplierOffers)
          .where(eq(qworxSupplierOffers.id, offerId))
          .for("update");
        if (!offer) return { kind: "missing" as const };
        const [reservation] = await tx
          .select({
            quantity: sql<string>`coalesce(sum(${qworxPurchaseOrders.quantity}), 0)`,
          })
          .from(qworxPurchaseOrders)
          .where(
            and(
              eq(qworxPurchaseOrders.offerId, offer.id),
              inArray(qworxPurchaseOrders.status, [
                "preparing",
                "pending",
                "confirmed",
              ]),
            ),
          );
        const available =
          Number(offer.quantity) - Number(reservation?.quantity ?? 0);
        if (available < quantity) return { kind: "stock" as const };
        const [order] = await tx
          .insert(qworxPurchaseOrders)
          .values({
            workshopId: workshop.id,
            supplierId: offer.supplierId,
            supplierName: offer.supplierName,
            offerId: offer.id,
            materialName: offer.materialName,
            category: offer.category,
            unit: offer.unit,
            itemId: item?.id ?? null,
            quantity: quantity.toFixed(2),
            totalPrice: (Number(offer.unitPrice) * quantity).toFixed(2),
            commissionAmount: "0",
            status: "preparing",
          })
          .returning();
        await tx
          .insert(qworxWorkshopSuppliers)
          .values({
            workshopId: workshop.id,
            supplierId: offer.supplierId,
          })
          .onConflictDoNothing();
        return { kind: "created" as const, order, offer };
      });
      if (creation.kind === "missing") {
        res.status(404).json({ error: "Supplier offer not found" });
        return;
      }
      if (creation.kind === "stock") {
        res
          .status(409)
          .json({ error: "Supplier stock is reserved by other orders" });
        return;
      }
      const { order, offer } = creation;
      await db.insert(qworxNotifications).values({
        recipientUserId: offer.supplierId,
        recipientRole: "supplier",
        actorName: workshop.name,
        kind: "purchase_order",
        title: "طلبية شراء جديدة",
        body: `طلبت ورشة ${workshop.name} كمية ${quantity} من ${offer.materialName}. الطلبية جاهزة للتحضير.`,
        href: `/suppliers/${encodeURIComponent(offer.supplierId)}`,
      });
      result = { order };
    } else if (action === "updatePurchaseOrderStatus") {
      const workshop = await workshopForOwner(userId);
      const orderId = text(data.orderId, 50);
      const status =
        data.status === "confirmed"
          ? "confirmed"
          : data.status === "received"
            ? "received"
            : data.status === "delivered"
              ? "delivered"
              : "";
      const deliveryPaymentMode =
        data.paymentMode === "credit" ? "credit" : "cash";
      const deliveryDueDate =
        data.dueDate === undefined ||
        data.dueDate === null ||
        data.dueDate === ""
          ? null
          : data.dueDate;
      const deliveryInvoiceNumber = text(data.invoiceNumber, 60);
      const effectiveInvoiceNumber =
        deliveryInvoiceNumber || `PO-${orderId.toUpperCase()}`;
      if (!status) {
        res.status(400).json({ error: "Valid order status is required" });
        return;
      }
      if (
        status === "delivered" &&
        data.paymentMode !== undefined &&
        data.paymentMode !== "cash" &&
        data.paymentMode !== "credit"
      ) {
        res.status(400).json({ error: "Valid delivery payment mode required" });
        return;
      }
      if (
        status === "delivered" &&
        deliveryPaymentMode === "credit" &&
        !isDateOnly(deliveryDueDate)
      ) {
        res
          .status(400)
          .json({ error: "A due date is required for credit delivery" });
        return;
      }
      if (deliveryDueDate !== null && !isDateOnly(deliveryDueDate)) {
        res.status(400).json({ error: "Valid delivery due date required" });
        return;
      }
      let updatedOrder;
      try {
        updatedOrder = await db.transaction(async (tx) => {
          const [order] = await tx
            .select()
            .from(qworxPurchaseOrders)
            .where(and(eq(qworxPurchaseOrders.id, orderId)))
            .for("update");
          const [actor] = await tx
            .select()
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, userId));
          const isOwner = !!workshop && order?.workshopId === workshop.id;
          const isSupplier =
            actor?.role === "supplier" && order?.supplierId === userId;
          const [destinationWorkshop] = order
            ? await tx
                .select()
                .from(qworxWorkshops)
                .where(eq(qworxWorkshops.id, order.workshopId))
                .for("update")
            : [];
          const canDeliver = ["preparing", "pending", "confirmed"].includes(
            order?.status ?? "",
          );
          if (
            !order ||
            (status === "confirmed" &&
              (!isSupplier || order.status !== "pending")) ||
            (status === "delivered" && (!isSupplier || !canDeliver)) ||
            (status === "received" &&
              (!isOwner || order.status !== "delivered")) ||
            ((status === "delivered" || status === "received") &&
              !destinationWorkshop)
          )
            return null;
          if (status === "delivered") {
            const [existingOrderInvoice] = await tx
              .select({ id: qworxSupplierInvoices.id })
              .from(qworxSupplierInvoices)
              .where(eq(qworxSupplierInvoices.purchaseOrderId, order.id));
            const [duplicateInvoiceNumber] = await tx
              .select({ id: qworxSupplierInvoices.id })
              .from(qworxSupplierInvoices)
              .where(
                and(
                  eq(qworxSupplierInvoices.supplierId, userId),
                  eq(qworxSupplierInvoices.workshopId, order.workshopId),
                  eq(
                    qworxSupplierInvoices.invoiceNumber,
                    effectiveInvoiceNumber,
                  ),
                ),
              );
            if (existingOrderInvoice || duplicateInvoiceNumber) return null;
          }
          const [updated] = await tx
            .update(qworxPurchaseOrders)
            .set({
              status,
              receivedAt:
                status === "received" || status === "delivered"
                  ? new Date()
                  : null,
            })
            .where(
              and(
                eq(qworxPurchaseOrders.id, order.id),
                eq(
                  qworxPurchaseOrders.status,
                  status === "confirmed" ? "pending" : order.status,
                ),
              ),
            )
            .returning();
          if (!updated) return null;
          if (status === "delivered") {
            let [item] = order.itemId
              ? await tx
                  .select()
                  .from(qworxInventoryItems)
                  .where(
                    and(
                      eq(qworxInventoryItems.id, order.itemId),
                      eq(
                        qworxInventoryItems.workshopId,
                        destinationWorkshop!.id,
                      ),
                      sql`lower(${qworxInventoryItems.name}) = lower(${order.materialName})`,
                      eq(qworxInventoryItems.category, order.category),
                      eq(qworxInventoryItems.unit, order.unit),
                    ),
                  )
              : await tx
                  .select()
                  .from(qworxInventoryItems)
                  .where(
                    and(
                      eq(
                        qworxInventoryItems.workshopId,
                        destinationWorkshop!.id,
                      ),
                      sql`lower(${qworxInventoryItems.name}) = lower(${order.materialName})`,
                      eq(qworxInventoryItems.category, order.category),
                      eq(qworxInventoryItems.unit, order.unit),
                    ),
                  )
                  .limit(1);
            if (item) {
              [item] = await tx
                .update(qworxInventoryItems)
                .set({
                  quantity: sql`${qworxInventoryItems.quantity} + ${order.quantity}`,
                })
                .where(eq(qworxInventoryItems.id, item.id))
                .returning();
            } else {
              [item] = await tx
                .insert(qworxInventoryItems)
                .values({
                  workshopId: destinationWorkshop!.id,
                  name: order.materialName,
                  category: order.category,
                  unit: order.unit,
                  quantity: order.quantity,
                  minimumQuantity: "0",
                })
                .returning();
            }
            const [offer] = order.offerId
              ? await tx
                  .select()
                  .from(qworxSupplierOffers)
                  .where(
                    and(
                      eq(qworxSupplierOffers.id, order.offerId),
                      eq(qworxSupplierOffers.supplierId, order.supplierId),
                    ),
                  )
                  .for("update")
              : [];
            if (!offer) throw new SupplierStockConflict();
            const [reservedOrders] = await tx
              .select({
                quantity: sql<string>`coalesce(sum(${qworxPurchaseOrders.quantity}), 0)::text`,
              })
              .from(qworxPurchaseOrders)
              .where(
                and(
                  eq(qworxPurchaseOrders.offerId, offer.id),
                  inArray(qworxPurchaseOrders.status, [
                    "preparing",
                    "pending",
                    "confirmed",
                  ]),
                  ne(qworxPurchaseOrders.id, order.id),
                ),
              );
            const available =
              Number(offer.quantity) - Number(reservedOrders?.quantity ?? 0);
            if (available < Number(order.quantity))
              throw new SupplierStockConflict();
            const [updatedOffer] = await tx
              .update(qworxSupplierOffers)
              .set({
                quantity: sql`${qworxSupplierOffers.quantity} - ${order.quantity}`,
              })
              .where(
                and(
                  eq(qworxSupplierOffers.id, offer.id),
                  gte(qworxSupplierOffers.quantity, order.quantity),
                ),
              )
              .returning();
            if (!updatedOffer) throw new SupplierStockConflict();
            if (offer.productId) {
              await tx
                .update(qworxSupplierProducts)
                .set({
                  quantity: updatedOffer.quantity,
                  availability:
                    Number(updatedOffer.quantity) > 0 ? "inStock" : "limited",
                  updatedAt: new Date(),
                })
                .where(
                  and(
                    eq(qworxSupplierProducts.id, offer.productId),
                    eq(qworxSupplierProducts.supplierId, order.supplierId),
                  ),
                );
            }
            await tx
              .insert(qworxWorkshopSuppliers)
              .values({
                workshopId: order.workshopId,
                supplierId: order.supplierId,
              })
              .onConflictDoNothing();
            const invoiceTotal = Number(order.totalPrice);
            const [invoice] = await tx
              .insert(qworxSupplierInvoices)
              .values({
                supplierId: order.supplierId,
                workshopId: order.workshopId,
                purchaseOrderId: order.id,
                invoiceNumber: effectiveInvoiceNumber,
                idempotencyKey: `purchase-order:${order.id}`,
                customerName: destinationWorkshop!.name,
                description: `توريد طلبية مواد: ${order.materialName}`,
                totalAmount: invoiceTotal.toFixed(2),
                paidAmount: (deliveryPaymentMode === "cash"
                  ? invoiceTotal
                  : 0
                ).toFixed(2),
                paymentMode: deliveryPaymentMode,
                dueDate:
                  deliveryPaymentMode === "credit" ? deliveryDueDate : null,
              })
              .returning();
            const unitPrice =
              Number(order.quantity) > 0
                ? invoiceTotal / Number(order.quantity)
                : 0;
            await tx.insert(qworxSupplierInvoiceItems).values({
              invoiceId: invoice.id,
              offerId: offer.id,
              productId: offer.productId,
              materialName: order.materialName,
              category: order.category,
              unit: order.unit,
              quantity: order.quantity,
              unitPrice: unitPrice.toFixed(2),
              totalAmount: invoiceTotal.toFixed(2),
            });
            await tx.insert(qworxInventoryMovements).values({
              workshopId: destinationWorkshop!.id,
              itemId: item.id,
              kind: "purchase",
              quantity: order.quantity,
              note: `فاتورة ${effectiveInvoiceNumber} · توريد من ${order.supplierName}`,
              referenceType: "supplier_invoice",
              referenceId: invoice.id,
            });
            if (deliveryPaymentMode === "credit") {
              const [supplierDebt] = await tx
                .insert(qworxSupplierDebts)
                .values({
                  supplierId: order.supplierId,
                  workshopId: order.workshopId,
                  invoiceId: invoice.id,
                  amount: invoiceTotal.toFixed(2),
                  paidAmount: "0",
                  dueDate: deliveryDueDate,
                  note: `فاتورة ${effectiveInvoiceNumber}`,
                })
                .returning();
              const [workshopDebt] = await tx
                .insert(qworxWorkshopDebts)
                .values({
                  workshopId: order.workshopId,
                  counterpartyName: order.supplierName,
                  counterpartyType: "supplier",
                  direction: "payable",
                  invoiceId: invoice.id,
                  amount: invoiceTotal.toFixed(2),
                  paidAmount: "0",
                  dueDate: deliveryDueDate!,
                  note: `فاتورة ${effectiveInvoiceNumber}`,
                })
                .returning();
              await tx
                .update(qworxSupplierDebts)
                .set({
                  workshopDebtId: workshopDebt.id,
                })
                .where(eq(qworxSupplierDebts.id, supplierDebt.id));
              await tx
                .update(qworxWorkshopDebts)
                .set({
                  supplierDebtId: supplierDebt.id,
                })
                .where(eq(qworxWorkshopDebts.id, workshopDebt.id));
            } else if (invoiceTotal > 0) {
              await tx.insert(qworxSupplierMoneyMovements).values({
                supplierId: order.supplierId,
                kind: "income",
                amount: invoiceTotal.toFixed(2),
                reason: `فاتورة ${effectiveInvoiceNumber} · ${destinationWorkshop!.name}`,
                referenceType: "supplier_invoice",
                referenceId: invoice.id,
              });
              await tx.insert(qworxWorkshopMoneyMovements).values({
                workshopId: order.workshopId,
                kind: "expense",
                amount: invoiceTotal.toFixed(2),
                reason: `فاتورة ${effectiveInvoiceNumber} من ${order.supplierName}`,
                movementDate: currentAlgiersDate(),
                sourceType: "supplier_invoice",
                sourceId: invoice.id,
              });
            }
          }
          if (status === "confirmed" || status === "delivered") {
            await tx.insert(qworxNotifications).values({
              recipientUserId: destinationWorkshop!.ownerId,
              recipientRole: "workshopOwner",
              actorName: order.supplierName,
              kind: "purchase_order",
              title:
                status === "delivered"
                  ? "تم توصيل الطلبية"
                  : "تم تأكيد الطلبية",
              body: `طلبية ${order.materialName} · ${order.quantity}`,
              href: "/management/orders",
            });
          }
          return updated;
        });
      } catch (error) {
        if (error instanceof SupplierStockConflict) {
          res
            .status(409)
            .json({ error: "Supplier stock is no longer available" });
          return;
        }
        throw error;
      }
      if (!updatedOrder) {
        res.status(409).json({ error: "Order cannot move to this status" });
        return;
      }
      result = { order: updatedOrder };
    } else if (action === "publishSupplierOffer") {
      const profile = (
        await db
          .select()
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const productId = text(data.productId, 50);
      const [product] = productId
        ? await db
            .select()
            .from(qworxSupplierProducts)
            .where(
              and(
                eq(qworxSupplierProducts.id, productId),
                eq(qworxSupplierProducts.supplierId, userId),
              ),
            )
        : [];
      const materialName = product?.name ?? text(data.materialName, 100);
      const category = product
        ? supplierOfferCategory(product.category)
        : text(data.category, 40);
      const unit = product
        ? supplierOfferUnit(product.priceUnit)
        : text(data.unit, 20);
      const unitPrice = product
        ? Number(product.specialOfferPrice ?? product.unitPrice)
        : Number(data.unitPrice);
      if (
        profile?.role !== "supplier" ||
        !materialName ||
        (productId &&
          (!product || product.priceHidden || product.unitPrice === null)) ||
        !["fabric", "foam", "wood", "accessories"].includes(category) ||
        ![
          "meter",
          "board",
          "box",
          "bag",
          "liter",
          "roll",
          "piece",
          "kg",
        ].includes(unit) ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        res.status(400).json({
          error: "Valid supplier profile and offer details are required",
        });
        return;
      }
      const quantity = product
        ? Number(product.quantity)
        : Number(data.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity < 0) {
        res
          .status(400)
          .json({ error: "Offer quantity must be zero or greater" });
        return;
      }
      const [existingOffer] = product
        ? await db
            .select()
            .from(qworxSupplierOffers)
            .where(
              and(
                eq(qworxSupplierOffers.supplierId, userId),
                or(
                  eq(qworxSupplierOffers.productId, product.id),
                  and(
                    isNull(qworxSupplierOffers.productId),
                    eq(qworxSupplierOffers.materialName, product.name),
                    eq(
                      qworxSupplierOffers.category,
                      supplierOfferCategory(product.category),
                    ),
                  ),
                ),
              ),
            )
            .limit(1)
        : [];
      const offerValues = {
        supplierId: userId,
        productId: product?.id ?? null,
        supplierName: profile.storeName || profile.name,
        materialName,
        category,
        unit,
        unitPrice: unitPrice.toFixed(2),
        quantity: quantity.toFixed(2),
      };
      const [offer] = existingOffer
        ? await db
            .update(qworxSupplierOffers)
            .set(offerValues)
            .where(eq(qworxSupplierOffers.id, existingOffer.id))
            .returning()
        : await db
            .insert(qworxSupplierOffers)
            .values(offerValues)
            .onConflictDoUpdate({
              target: qworxSupplierOffers.productId,
              set: offerValues,
            })
            .returning();
      result = { offer };
    } else if (action === "adjustSupplierOffer") {
      const profile = (
        await db
          .select()
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const offerId = text(data.offerId, 50);
      const unitPrice =
        data.unitPrice === undefined ? undefined : Number(data.unitPrice);
      const quantityDelta =
        data.quantityDelta === undefined
          ? undefined
          : Number(data.quantityDelta);
      const absoluteQuantity =
        data.quantity === undefined ? undefined : Number(data.quantity);
      const [offer] =
        profile?.role === "supplier"
          ? await db
              .select()
              .from(qworxSupplierOffers)
              .where(
                and(
                  eq(qworxSupplierOffers.id, offerId),
                  eq(qworxSupplierOffers.supplierId, userId),
                ),
              )
          : [];
      if (
        !offer ||
        (unitPrice !== undefined &&
          (!Number.isFinite(unitPrice) || unitPrice < 0)) ||
        (quantityDelta !== undefined && !Number.isFinite(quantityDelta)) ||
        (absoluteQuantity !== undefined &&
          (!Number.isFinite(absoluteQuantity) || absoluteQuantity < 0))
      ) {
        res.status(400).json({ error: "Valid offer update is required" });
        return;
      }
      const updateResult = await db.transaction(async (tx) => {
        const [lockedOffer] = await tx
          .select()
          .from(qworxSupplierOffers)
          .where(
            and(
              eq(qworxSupplierOffers.id, offer.id),
              eq(qworxSupplierOffers.supplierId, userId),
            ),
          )
          .for("update");
        if (!lockedOffer) return { kind: "missing" as const };
        const nextQuantity =
          absoluteQuantity ??
          Number(lockedOffer.quantity) + (quantityDelta ?? 0);
        if (nextQuantity < 0) return { kind: "negative" as const };
        const [reservation] = await tx
          .select({
            quantity: sql<string>`coalesce(sum(${qworxPurchaseOrders.quantity}), 0)`,
          })
          .from(qworxPurchaseOrders)
          .where(
            and(
              eq(qworxPurchaseOrders.offerId, lockedOffer.id),
              inArray(qworxPurchaseOrders.status, [
                "preparing",
                "pending",
                "confirmed",
              ]),
            ),
          );
        if (nextQuantity < Number(reservation?.quantity ?? 0)) {
          return { kind: "reserved" as const };
        }
        const [updated] = await tx
          .update(qworxSupplierOffers)
          .set({
            ...(unitPrice !== undefined
              ? { unitPrice: unitPrice.toFixed(2) }
              : {}),
            quantity: nextQuantity.toFixed(2),
          })
          .where(eq(qworxSupplierOffers.id, lockedOffer.id))
          .returning();
        if (updated.productId) {
          await tx
            .update(qworxSupplierProducts)
            .set({
              quantity: updated.quantity,
              availability: nextQuantity > 0 ? "inStock" : "limited",
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(qworxSupplierProducts.id, updated.productId),
                eq(qworxSupplierProducts.supplierId, userId),
              ),
            );
        }
        return { kind: "updated" as const, offer: updated };
      });
      if (updateResult.kind === "negative") {
        res.status(400).json({ error: "Offer stock cannot be negative" });
        return;
      }
      if (updateResult.kind === "reserved") {
        res.status(409).json({ error: "Stock is reserved by active orders" });
        return;
      }
      if (updateResult.kind === "missing") {
        res.status(404).json({ error: "Supplier offer not found" });
        return;
      }
      result = { offer: updateResult.offer };
    } else if (action === "saveSupplierProduct") {
      const profile = (
        await db
          .select()
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      if (profile?.role !== "supplier") {
        res.status(403).json({ error: "Supplier profile required" });
        return;
      }
      const productId = text(data.productId, 50);
      const name = text(data.name, 100);
      const category = text(data.category, 60);
      const mediaUrl = text(data.mediaUrl, 500);
      const description = text(data.description, 240);
      const details = text(data.details, 240);
      const priceUnit = text(data.priceUnit, 30);
      if (productId && !isUuid(productId)) {
        res.status(400).json({ error: "Valid product ID is required" });
        return;
      }
      const availability = text(data.availability, 20);
      const unitPrice =
        data.unitPrice === undefined ||
        data.unitPrice === null ||
        data.unitPrice === ""
          ? null
          : Number(data.unitPrice);
      const specialOfferPrice =
        data.specialOfferPrice === undefined ||
        data.specialOfferPrice === null ||
        data.specialOfferPrice === ""
          ? null
          : Number(data.specialOfferPrice);
      const quantity =
        data.quantity === undefined ||
        data.quantity === null ||
        data.quantity === ""
          ? null
          : Number(data.quantity);
      if (
        !name ||
        !category ||
        !mediaUrl.startsWith("/objects/") ||
        !["inStock", "limited", "onOrder"].includes(availability) ||
        (unitPrice !== null &&
          (!Number.isFinite(unitPrice) || unitPrice < 0)) ||
        (specialOfferPrice !== null &&
          (!Number.isFinite(specialOfferPrice) ||
            specialOfferPrice < 0 ||
            unitPrice === null ||
            data.priceHidden === true ||
            specialOfferPrice >= unitPrice)) ||
        (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) ||
        (data.priceHidden !== undefined &&
          typeof data.priceHidden !== "boolean")
      ) {
        res.status(400).json({
          error: "Valid supplier product details and image are required",
        });
        return;
      }
      const productValues = {
        supplierId: userId,
        name,
        category,
        mediaUrl,
        description,
        details,
        unitPrice: unitPrice === null ? null : unitPrice.toFixed(2),
        specialOfferPrice:
          specialOfferPrice === null ? null : specialOfferPrice.toFixed(2),
        priceUnit,
        priceHidden: data.priceHidden === true,
        quantity: (quantity ?? 0).toFixed(2),
        availability,
        updatedAt: new Date(),
      };
      let product;
      try {
        product = await db.transaction(async (tx) => {
          let savedProduct;
          if (productId) {
            const [currentProduct] = await tx
              .select()
              .from(qworxSupplierProducts)
              .where(
                and(
                  eq(qworxSupplierProducts.id, productId),
                  eq(qworxSupplierProducts.supplierId, userId),
                ),
              );
            if (!currentProduct) return null;
            [savedProduct] = await tx
              .update(qworxSupplierProducts)
              .set({
                ...productValues,
                quantity: (quantity ?? Number(currentProduct.quantity)).toFixed(
                  2,
                ),
              })
              .where(
                and(
                  eq(qworxSupplierProducts.id, productId),
                  eq(qworxSupplierProducts.supplierId, userId),
                ),
              )
              .returning();
            if (!savedProduct) return null;
          } else {
            [savedProduct] = await tx
              .insert(qworxSupplierProducts)
              .values(productValues)
              .returning();
          }
          const [existingOffer] = await tx
            .select()
            .from(qworxSupplierOffers)
            .where(
              and(
                eq(qworxSupplierOffers.supplierId, userId),
                or(
                  eq(qworxSupplierOffers.productId, savedProduct.id),
                  and(
                    isNull(qworxSupplierOffers.productId),
                    eq(qworxSupplierOffers.materialName, name),
                    eq(
                      qworxSupplierOffers.category,
                      supplierOfferCategory(category),
                    ),
                  ),
                ),
              ),
            )
            .limit(1)
            .for("update");
          if (existingOffer && quantity !== null) {
            const [reservation] = await tx
              .select({
                quantity: sql<string>`coalesce(sum(${qworxPurchaseOrders.quantity}), 0)`,
              })
              .from(qworxPurchaseOrders)
              .where(
                and(
                  eq(qworxPurchaseOrders.offerId, existingOffer.id),
                  inArray(qworxPurchaseOrders.status, [
                    "preparing",
                    "pending",
                    "confirmed",
                  ]),
                ),
              );
            if (quantity < Number(reservation?.quantity ?? 0)) {
              throw new SupplierStockConflict();
            }
          }
          const effectiveQuantity =
            quantity ??
            Number(existingOffer?.quantity ?? savedProduct.quantity);
          if (effectiveQuantity !== Number(savedProduct.quantity)) {
            [savedProduct] = await tx
              .update(qworxSupplierProducts)
              .set({ quantity: effectiveQuantity.toFixed(2) })
              .where(eq(qworxSupplierProducts.id, savedProduct.id))
              .returning();
          }
          const canSell = unitPrice !== null && !productValues.priceHidden;
          if (canSell) {
            const offerValues = {
              supplierId: userId,
              productId: savedProduct.id,
              supplierName: profile.storeName || profile.name,
              materialName: name,
              category: supplierOfferCategory(category),
              unit: supplierOfferUnit(priceUnit),
              unitPrice: (specialOfferPrice ?? unitPrice).toFixed(2),
              quantity: effectiveQuantity.toFixed(2),
            };
            if (existingOffer) {
              await tx
                .update(qworxSupplierOffers)
                .set(offerValues)
                .where(eq(qworxSupplierOffers.id, existingOffer.id));
            } else {
              await tx
                .insert(qworxSupplierOffers)
                .values(offerValues)
                .onConflictDoUpdate({
                  target: qworxSupplierOffers.productId,
                  set: offerValues,
                });
            }
          } else if (
            existingOffer &&
            (productValues.priceHidden || data.unitPrice !== undefined)
          ) {
            await tx
              .update(qworxSupplierOffers)
              .set({ quantity: "0" })
              .where(eq(qworxSupplierOffers.id, existingOffer.id));
          }
          return savedProduct;
        });
      } catch (error) {
        if (error instanceof SupplierStockConflict) {
          res.status(409).json({ error: "Stock is reserved by active orders" });
          return;
        }
        throw error;
      }
      if (!product) {
        res.status(404).json({ error: "Supplier product not found" });
        return;
      }
      result = { product };
    } else if (action === "deleteSupplierProduct") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const productId = text(data.productId, 50);
      if (profile?.role !== "supplier" || !isUuid(productId)) {
        res.status(403).json({
          error: "Supplier profile and valid product ID are required",
        });
        return;
      }
      const deletion = await db.transaction(async (tx) => {
        const [product] = await tx
          .select()
          .from(qworxSupplierProducts)
          .where(
            and(
              eq(qworxSupplierProducts.id, productId),
              eq(qworxSupplierProducts.supplierId, userId),
            ),
          )
          .for("update");
        if (!product) return "missing";
        const [offer] = await tx
          .select({ id: qworxSupplierOffers.id })
          .from(qworxSupplierOffers)
          .where(
            and(
              eq(qworxSupplierOffers.supplierId, userId),
              eq(qworxSupplierOffers.productId, product.id),
            ),
          )
          .for("update");
        if (offer) {
          const activeOrders = await tx
            .select({ id: qworxPurchaseOrders.id })
            .from(qworxPurchaseOrders)
            .where(
              and(
                eq(qworxPurchaseOrders.offerId, offer.id),
                inArray(qworxPurchaseOrders.status, [
                  "preparing",
                  "pending",
                  "confirmed",
                ]),
              ),
            )
            .limit(1);
          if (activeOrders.length) return "active_orders";
        }
        await tx
          .delete(qworxSupplierProducts)
          .where(eq(qworxSupplierProducts.id, product.id));
        return "deleted";
      });
      if (deletion === "missing") {
        res.status(404).json({ error: "Supplier product not found" });
        return;
      }
      if (deletion === "active_orders") {
        res
          .status(409)
          .json({ error: "Finish active orders before deleting this product" });
        return;
      }
      result = { productId };
    } else if (action === "createSupplierDebt") {
      const profile = (
        await db
          .select()
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const workshopId = text(data.workshopId, 50);
      const amount = Number(data.amount);
      const note = text(data.note, 200);
      const dueDate =
        data.dueDate === undefined ||
        data.dueDate === null ||
        data.dueDate === ""
          ? addDateOnlyDays(currentAlgiersDate(), 30)
          : data.dueDate;
      if (
        profile?.role !== "supplier" ||
        !isUuid(workshopId) ||
        !isValidMoney(amount) ||
        !isDateOnly(dueDate)
      ) {
        res
          .status(400)
          .json({ error: "Valid workshop and debt amount are required" });
        return;
      }
      const debt = await db.transaction(async (tx) => {
        const [workshop] = await tx
          .select()
          .from(qworxWorkshops)
          .where(eq(qworxWorkshops.id, workshopId))
          .for("update");
        const [relation] = await tx
          .select({ id: qworxWorkshopSuppliers.id })
          .from(qworxWorkshopSuppliers)
          .where(
            and(
              eq(qworxWorkshopSuppliers.workshopId, workshopId),
              eq(qworxWorkshopSuppliers.supplierId, userId),
            ),
          );
        if (!workshop || !relation) return null;
        const debtNote =
          note ||
          `دين مسجل بين ${profile.storeName || profile.name} و${workshop.name}`;
        const [supplierDebt] = await tx
          .insert(qworxSupplierDebts)
          .values({
            supplierId: userId,
            workshopId,
            amount: amount.toFixed(2),
            paidAmount: "0",
            note: debtNote,
            dueDate,
          })
          .returning();
        const [workshopDebt] = await tx
          .insert(qworxWorkshopDebts)
          .values({
            workshopId,
            counterpartyName: profile.storeName || profile.name,
            counterpartyType: "supplier",
            direction: "payable",
            supplierDebtId: supplierDebt.id,
            amount: amount.toFixed(2),
            paidAmount: "0",
            dueDate,
            note: debtNote,
          })
          .returning();
        const [saved] = await tx
          .update(qworxSupplierDebts)
          .set({ workshopDebtId: workshopDebt.id })
          .where(eq(qworxSupplierDebts.id, supplierDebt.id))
          .returning();
        return saved;
      });
      if (!debt) {
        res.status(409).json({
          error: "Link this supplier to the workshop before creating a debt",
        });
        return;
      }
      result = { debt };
    } else if (action === "settleSupplierDebt") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const debtId = text(data.debtId, 50);
      const amount = Number(data.amount);
      if (
        profile?.role !== "supplier" ||
        !isUuid(debtId) ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        res.status(400).json({ error: "Valid debt and payment are required" });
        return;
      }
      const updated = await db.transaction(async (tx) => {
        const [reference] = await tx
          .select({
            invoiceId: qworxSupplierDebts.invoiceId,
          })
          .from(qworxSupplierDebts)
          .where(
            and(
              eq(qworxSupplierDebts.id, debtId),
              eq(qworxSupplierDebts.supplierId, userId),
            ),
          );
        if (!reference) return null;
        const [invoice] = reference.invoiceId
          ? await tx
              .select()
              .from(qworxSupplierInvoices)
              .where(eq(qworxSupplierInvoices.id, reference.invoiceId))
              .for("update")
          : [];
        const [debt] = await tx
          .select()
          .from(qworxSupplierDebts)
          .where(
            and(
              eq(qworxSupplierDebts.id, debtId),
              eq(qworxSupplierDebts.supplierId, userId),
            ),
          )
          .for("update");
        if (!debt) return null;
        const [workshopDebt] = debt.workshopDebtId
          ? await tx
              .select()
              .from(qworxWorkshopDebts)
              .where(
                and(
                  eq(qworxWorkshopDebts.id, debt.workshopDebtId),
                  eq(qworxWorkshopDebts.workshopId, debt.workshopId),
                ),
              )
              .for("update")
          : [];
        const remaining = Math.max(
          0,
          Number(debt.amount) - Number(debt.paidAmount),
        );
        const paidNow = Math.min(remaining, amount);
        if (paidNow <= 0) return debt;
        if (
          (debt.workshopDebtId && !workshopDebt) ||
          (workshopDebt &&
            paidNow >
              Number(workshopDebt.amount) - Number(workshopDebt.paidAmount)) ||
          (invoice &&
            paidNow > Number(invoice.totalAmount) - Number(invoice.paidAmount))
        )
          return null;
        const [saved] = await tx
          .update(qworxSupplierDebts)
          .set({ paidAmount: (Number(debt.paidAmount) + paidNow).toFixed(2) })
          .where(eq(qworxSupplierDebts.id, debt.id))
          .returning();
        if (workshopDebt) {
          const nextPaid = Number(workshopDebt.paidAmount) + paidNow;
          await tx
            .update(qworxWorkshopDebts)
            .set({ paidAmount: nextPaid.toFixed(2) })
            .where(eq(qworxWorkshopDebts.id, workshopDebt.id));
          await tx.insert(qworxWorkshopMoneyMovements).values({
            workshopId: debt.workshopId,
            kind: "expense",
            amount: paidNow.toFixed(2),
            reason: `دفعة للمورد · ${debt.note || debt.id.slice(0, 8)}`,
            movementDate: currentAlgiersDate(),
            sourceType: "supplier_debt_payment",
            sourceId: workshopDebt.id,
          });
        }
        if (invoice) {
          await tx
            .update(qworxSupplierInvoices)
            .set({
              paidAmount: (Number(invoice.paidAmount) + paidNow).toFixed(2),
              updatedAt: new Date(),
            })
            .where(eq(qworxSupplierInvoices.id, invoice.id));
        }
        await tx.insert(qworxSupplierMoneyMovements).values({
          supplierId: userId,
          kind: "income",
          amount: paidNow.toFixed(2),
          reason: `دفعة من ورشة ${debt.workshopId}`,
          referenceType: "workshop_debt_payment",
          referenceId: debt.id,
        });
        return saved;
      });
      if (!updated) {
        res.status(404).json({ error: "Supplier debt not found" });
        return;
      }
      result = { debt: updated };
    } else if (action === "createSupplierInvoice") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const customerName = text(data.customerName, 120);
      const invoiceNumber = text(data.invoiceNumber, 60);
      const description = text(data.description, 300);
      const totalAmount = Number(data.totalAmount);
      const paidAmount = Number(data.paidAmount ?? 0);
      const dueDate =
        data.dueDate === undefined ||
        data.dueDate === null ||
        data.dueDate === ""
          ? null
          : data.dueDate;
      const workshopId = text(data.workshopId, 50);
      if (workshopId) {
        const idempotencyKey = text(data.idempotencyKey, 50);
        const paymentMode =
          data.paymentMode === "credit"
            ? "credit"
            : data.paymentMode === "cash"
              ? "cash"
              : "";
        const rawLines = Array.isArray(data.items) ? data.items : [];
        const lines = rawLines.map((value) => {
          const item =
            value && typeof value === "object"
              ? (value as Record<string, unknown>)
              : {};
          return {
            offerId: text(item.offerId, 50),
            quantity: Number(item.quantity),
          };
        });
        if (
          profile?.role !== "supplier" ||
          !isUuid(workshopId) ||
          !invoiceNumber ||
          !isUuid(idempotencyKey) ||
          !paymentMode ||
          lines.length < 1 ||
          lines.length > 30 ||
          lines.some(
            (line) =>
              !isUuid(line.offerId) ||
              !Number.isFinite(line.quantity) ||
              line.quantity <= 0 ||
              line.quantity > 99_999_999 ||
              Math.abs(Math.round(line.quantity * 100) - line.quantity * 100) >
                0.0001,
          ) ||
          new Set(lines.map((line) => line.offerId)).size !== lines.length ||
          (paymentMode === "credit" && !isDateOnly(dueDate)) ||
          (dueDate !== null && !isDateOnly(dueDate))
        ) {
          res.status(400).json({
            error: "Valid linked workshop invoice and item lines are required",
          });
          return;
        }
        let created;
        try {
          created = await createLinkedSupplierInvoice({
            supplierId: userId,
            workshopId,
            invoiceNumber,
            idempotencyKey,
            description,
            paymentMode,
            dueDate,
            lines: lines.sort((left, right) =>
              left.offerId.localeCompare(right.offerId),
            ),
          });
        } catch (error) {
          if (error instanceof SupplierStockConflict) {
            res.status(409).json({
              error: "Supplier stock changed while completing the invoice",
            });
            return;
          }
          throw error;
        }
        if (created.kind === "workshop_missing") {
          res.status(404).json({ error: "Workshop not found" });
          return;
        }
        if (created.kind === "not_linked") {
          res
            .status(409)
            .json({ error: "Link the workshop before creating an invoice" });
          return;
        }
        if (created.kind === "invoice_number_conflict") {
          res.status(409).json({
            error: "This invoice number is already used for the workshop",
          });
          return;
        }
        if (created.kind === "offer_missing") {
          res.status(404).json({ error: "Supplier item not found" });
          return;
        }
        if (created.kind === "stock_conflict") {
          res.status(409).json({
            error: `Insufficient supplier stock for ${created.materialName}`,
          });
          return;
        }
        if (created.kind === "invalid_total") {
          res
            .status(400)
            .json({ error: "Invoice total is outside the allowed range" });
          return;
        }
        result = {
          invoice: created.invoice,
          repeated: created.kind === "duplicate",
        };
        res.json(QworxActionResponse.parse({ ok: true, result }));
        return;
      }
      if (
        profile?.role !== "supplier" ||
        !customerName ||
        !Number.isFinite(totalAmount) ||
        totalAmount <= 0 ||
        !Number.isFinite(paidAmount) ||
        paidAmount < 0 ||
        paidAmount > totalAmount ||
        (dueDate !== null && !isDateOnly(dueDate))
      ) {
        res.status(400).json({ error: "Valid invoice details are required" });
        return;
      }
      const invoice = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(qworxSupplierInvoices)
          .values({
            supplierId: userId,
            invoiceNumber,
            customerName,
            description,
            totalAmount: totalAmount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            dueDate,
          })
          .returning();
        if (paidAmount > 0) {
          await tx.insert(qworxSupplierMoneyMovements).values({
            supplierId: userId,
            kind: "income",
            amount: paidAmount.toFixed(2),
            reason: `دفعة فاتورة ${invoiceNumber || created.id.slice(0, 8)} من ${customerName}`,
            referenceType: "invoice",
            referenceId: created.id,
          });
        }
        return created;
      });
      result = { invoice };
    } else if (action === "cancelSupplierInvoice") {
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const invoiceId = text(data.invoiceId, 50);
      if (profile?.role !== "supplier" || !isUuid(invoiceId)) {
        res.status(400).json({ error: "Valid supplier invoice is required" });
        return;
      }
      const cancelled = await cancelLinkedSupplierInvoice(userId, invoiceId);
      if (cancelled.kind === "invoice_missing") {
        res.status(404).json({ error: "Supplier invoice not found" });
        return;
      }
      if (cancelled.kind === "workshop_missing") {
        res.status(404).json({ error: "Linked workshop not found" });
        return;
      }
      if (cancelled.kind === "not_linked") {
        res
          .status(409)
          .json({ error: "Only linked workshop invoices can be cancelled" });
        return;
      }
      if (cancelled.kind === "stock_conflict") {
        res.status(409).json({
          error:
            "Invoice stock cannot be safely reversed; linked inventory has changed",
        });
        return;
      }
      result = {
        invoice: cancelled.kind === "cancelled" ? cancelled.invoice : undefined,
        alreadyCancelled: cancelled.kind === "already_cancelled",
      };
    } else if (action === "recordSupplierInvoicePayment") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const invoiceId = text(data.invoiceId, 50);
      const amount = Number(data.amount);
      if (
        profile?.role !== "supplier" ||
        !isUuid(invoiceId) ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        res.status(400).json({ error: "Valid invoice payment is required" });
        return;
      }
      const invoice = await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(qworxSupplierInvoices)
          .where(
            and(
              eq(qworxSupplierInvoices.id, invoiceId),
              eq(qworxSupplierInvoices.supplierId, userId),
            ),
          )
          .for("update");
        if (!current || current.status === "cancelled") return null;
        const remaining = Math.max(
          0,
          Number(current.totalAmount) - Number(current.paidAmount),
        );
        const paidNow = Math.min(remaining, amount);
        if (paidNow <= 0) return current;
        const [supplierDebt] = current.workshopId
          ? await tx
              .select()
              .from(qworxSupplierDebts)
              .where(
                and(
                  eq(qworxSupplierDebts.invoiceId, current.id),
                  eq(qworxSupplierDebts.supplierId, userId),
                ),
              )
              .for("update")
          : [];
        const [workshopDebt] = current.workshopId
          ? await tx
              .select()
              .from(qworxWorkshopDebts)
              .where(
                and(
                  eq(qworxWorkshopDebts.invoiceId, current.id),
                  eq(qworxWorkshopDebts.workshopId, current.workshopId),
                ),
              )
              .for("update")
          : [];
        if (
          Boolean(supplierDebt) !== Boolean(workshopDebt) ||
          (supplierDebt &&
            paidNow >
              Number(supplierDebt.amount) - Number(supplierDebt.paidAmount)) ||
          (workshopDebt &&
            paidNow >
              Number(workshopDebt.amount) - Number(workshopDebt.paidAmount))
        ) {
          return null;
        }
        const [saved] = await tx
          .update(qworxSupplierInvoices)
          .set({
            paidAmount: (Number(current.paidAmount) + paidNow).toFixed(2),
            updatedAt: new Date(),
          })
          .where(eq(qworxSupplierInvoices.id, current.id))
          .returning();
        if (supplierDebt) {
          await tx
            .update(qworxSupplierDebts)
            .set({
              paidAmount: (Number(supplierDebt.paidAmount) + paidNow).toFixed(
                2,
              ),
            })
            .where(eq(qworxSupplierDebts.id, supplierDebt.id));
        }
        if (workshopDebt && current.workshopId) {
          await tx
            .update(qworxWorkshopDebts)
            .set({
              paidAmount: (Number(workshopDebt.paidAmount) + paidNow).toFixed(
                2,
              ),
            })
            .where(eq(qworxWorkshopDebts.id, workshopDebt.id));
          await tx.insert(qworxWorkshopMoneyMovements).values({
            workshopId: current.workshopId,
            kind: "expense",
            amount: paidNow.toFixed(2),
            reason: `دفعة فاتورة ${current.invoiceNumber} للمورد`,
            movementDate: currentAlgiersDate(),
            sourceType: "supplier_invoice_payment",
            sourceId: current.id,
          });
        }
        await tx.insert(qworxSupplierMoneyMovements).values({
          supplierId: userId,
          kind: "income",
          amount: paidNow.toFixed(2),
          reason: `دفعة فاتورة ${current.invoiceNumber || current.id.slice(0, 8)} من ${current.customerName}`,
          referenceType: "invoice_payment",
          referenceId: current.id,
        });
        return saved;
      });
      if (!invoice) {
        res.status(404).json({ error: "Supplier invoice not found" });
        return;
      }
      result = { invoice };
    } else if (action === "createSupplierPayable") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const providerName = text(data.providerName, 120);
      const note = text(data.note, 300);
      const amount = Number(data.amount);
      const paidAmount = Number(data.paidAmount ?? 0);
      const dueDate =
        data.dueDate === undefined ||
        data.dueDate === null ||
        data.dueDate === ""
          ? null
          : data.dueDate;
      if (
        profile?.role !== "supplier" ||
        !providerName ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isFinite(paidAmount) ||
        paidAmount < 0 ||
        paidAmount > amount ||
        (dueDate !== null && !isDateOnly(dueDate))
      ) {
        res
          .status(400)
          .json({ error: "Valid provider debt details are required" });
        return;
      }
      const payable = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(qworxSupplierPayables)
          .values({
            supplierId: userId,
            providerName,
            amount: amount.toFixed(2),
            paidAmount: paidAmount.toFixed(2),
            note,
            dueDate,
          })
          .returning();
        if (paidAmount > 0) {
          await tx.insert(qworxSupplierMoneyMovements).values({
            supplierId: userId,
            kind: "expense",
            amount: paidAmount.toFixed(2),
            reason: `دفعة لمزوّد ${providerName}`,
            referenceType: "provider_payable",
            referenceId: created.id,
          });
        }
        return created;
      });
      result = { payable };
    } else if (action === "settleSupplierPayable") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const payableId = text(data.payableId, 50);
      const amount = Number(data.amount);
      if (
        profile?.role !== "supplier" ||
        !isUuid(payableId) ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        res
          .status(400)
          .json({ error: "Valid payable and payment are required" });
        return;
      }
      const payable = await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(qworxSupplierPayables)
          .where(
            and(
              eq(qworxSupplierPayables.id, payableId),
              eq(qworxSupplierPayables.supplierId, userId),
            ),
          )
          .for("update");
        if (!current) return null;
        const remaining = Math.max(
          0,
          Number(current.amount) - Number(current.paidAmount),
        );
        const paidNow = Math.min(remaining, amount);
        if (paidNow <= 0) return current;
        const [saved] = await tx
          .update(qworxSupplierPayables)
          .set({
            paidAmount: (Number(current.paidAmount) + paidNow).toFixed(2),
            updatedAt: new Date(),
          })
          .where(eq(qworxSupplierPayables.id, current.id))
          .returning();
        await tx.insert(qworxSupplierMoneyMovements).values({
          supplierId: userId,
          kind: "expense",
          amount: paidNow.toFixed(2),
          reason: `دفعة لمزوّد ${current.providerName}`,
          referenceType: "provider_payable_payment",
          referenceId: current.id,
        });
        return saved;
      });
      if (!payable) {
        res.status(404).json({ error: "Supplier payable not found" });
        return;
      }
      result = { payable };
    } else if (action === "createSupplierMoneyMovement") {
      const profile = (
        await db
          .select({ role: qworxProfiles.role })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const kind =
        data.kind === "income" || data.kind === "expense" ? data.kind : "";
      const amount = Number(data.amount);
      const reason = text(data.reason, 240);
      if (
        profile?.role !== "supplier" ||
        !kind ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !reason
      ) {
        res
          .status(400)
          .json({ error: "Valid cash movement details are required" });
        return;
      }
      const [movement] = await db
        .insert(qworxSupplierMoneyMovements)
        .values({
          supplierId: userId,
          kind,
          amount: amount.toFixed(2),
          reason,
        })
        .returning();
      result = { movement };
    } else if (action === "broadcastSupplierOffer") {
      const profile = (
        await db
          .select()
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId))
      )[0];
      const message = text(data.message, 180);
      if (profile?.role !== "supplier" || message.length < 4) {
        res
          .status(400)
          .json({ error: "A supplier profile and offer message are required" });
        return;
      }
      const owners = await db
        .select({ id: qworxProfiles.id })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.role, "workshopOwner"));
      if (owners.length)
        await db.insert(qworxNotifications).values(
          owners.map((owner) => ({
            recipientUserId: owner.id,
            recipientRole: "workshopOwner",
            actorName: profile.name,
            kind: "supplier_offer",
            title: "عرض جديد من مورد",
            body: message,
            href: "/",
          })),
        );
      result = { notified: owners.length };
    } else if (action === "toggleSavedProfile") {
      const profileId = text(data.profileId, 100);
      if (!profileId || profileId === userId) {
        res.status(400).json({ error: "A different profile is required" });
        return;
      }
      const [target] = await db
        .select({ id: qworxProfiles.id, role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, profileId));
      if (
        !target ||
        ![
          "supplier",
          "worker",
          "customer",
          "showroom",
          "workshopOwner",
          "transporter",
        ].includes(target.role)
      ) {
        res.status(404).json({ error: "Saveable profile not found" });
        return;
      }
      const [saved] = await db
        .select()
        .from(qworxSavedProfiles)
        .where(
          and(
            eq(qworxSavedProfiles.userId, userId),
            eq(qworxSavedProfiles.profileId, profileId),
          ),
        );
      if (saved) {
        await db
          .delete(qworxSavedProfiles)
          .where(
            and(
              eq(qworxSavedProfiles.userId, userId),
              eq(qworxSavedProfiles.profileId, profileId),
            ),
          );
      } else {
        await db
          .insert(qworxSavedProfiles)
          .values({ userId, profileId })
          .onConflictDoNothing();
      }
      result = { saved: !saved, profileId };
    } else if (action === "toggleProfileFollow") {
      const profileId = text(data.profileId, 100);
      if (!profileId || profileId === userId) {
        res.status(400).json({ error: "A different profile is required" });
        return;
      }
      const [target] = await db
        .select({
          id: qworxProfiles.id,
          role: qworxProfiles.role,
          name: qworxProfiles.name,
        })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, profileId));
      if (
        !target ||
        ![
          "workshopOwner",
          "worker",
          "supplier",
          "customer",
          "showroom",
          "transporter",
        ].includes(target.role)
      ) {
        res.status(404).json({ error: "Followable profile not found" });
        return;
      }
      const [existingFollow] = await db
        .select()
        .from(qworxFollows)
        .where(
          and(
            eq(qworxFollows.followerId, userId),
            eq(qworxFollows.followedProfileId, profileId),
          ),
        );
      if (existingFollow) {
        await db
          .delete(qworxFollows)
          .where(
            and(
              eq(qworxFollows.followerId, userId),
              eq(qworxFollows.followedProfileId, profileId),
            ),
          );
      } else {
        const [createdFollow] = await db
          .insert(qworxFollows)
          .values({
            followerId: userId,
            followedProfileId: profileId,
          })
          .onConflictDoNothing()
          .returning();
        if (createdFollow) {
          const [actor] = await db
            .select({ name: qworxProfiles.name })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, userId));
          await db.insert(qworxNotifications).values({
            recipientUserId: target.id,
            recipientRole: target.role,
            actorName: actor?.name ?? "مستخدم Qworx",
            kind: "new_follower",
            title: "متابع جديد",
            body: `بدأ ${actor?.name ?? "مستخدم Qworx"} بمتابعة حسابك.`,
            href: `/profiles/${encodeURIComponent(userId)}`,
          });
        }
      }
      result = { following: !existingFollow, profileId };
    } else if (action === "publishStory") {
      const [profile] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const mediaUrl = text(data.mediaUrl, 500);
      const mediaType = data.mediaType === "video" ? "video" : "photo";
      const caption = text(data.caption, 240);
      if (!profile || !mediaUrl.startsWith("/objects/")) {
        res.status(400).json({
          error: "A saved profile and uploaded story media are required",
        });
        return;
      }
      const [story] = await db
        .insert(qworxStories)
        .values({
          authorId: userId,
          caption,
          mediaUrl,
          mediaType,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        })
        .returning();
      result = { story };
    } else if (action === "deleteStory") {
      const storyId = text(data.storyId, 50);
      const [story] = await db
        .delete(qworxStories)
        .where(
          and(eq(qworxStories.id, storyId), eq(qworxStories.authorId, userId)),
        )
        .returning({ id: qworxStories.id, mediaUrl: qworxStories.mediaUrl });
      if (!story) {
        res.status(404).json({ error: "Story not found" });
        return;
      }
      await deleteStoredObjectIfPresent(story.mediaUrl);
      result = { deleted: true };
    } else if (action === "setStoryPrivacy") {
      const storyId = text(data.storyId, 50);
      const visibility = text(data.visibility, 20);
      if (!storyId || !["public", "private"].includes(visibility)) {
        res
          .status(400)
          .json({ error: "A story and valid privacy setting are required" });
        return;
      }
      const [story] = await db
        .update(qworxStories)
        .set({ visibility })
        .where(
          and(
            eq(qworxStories.id, storyId),
            eq(qworxStories.authorId, userId),
            gte(qworxStories.expiresAt, new Date()),
          ),
        )
        .returning({
          id: qworxStories.id,
          visibility: qworxStories.visibility,
        });
      if (!story) {
        res.status(404).json({ error: "Story not found" });
        return;
      }
      result = { story };
    } else if (action === "recordStoryView") {
      const storyId = text(data.storyId, 50);
      const [story] = await db
        .select({
          id: qworxStories.id,
          authorId: qworxStories.authorId,
          visibility: qworxStories.visibility,
        })
        .from(qworxStories)
        .where(
          and(
            eq(qworxStories.id, storyId),
            gte(qworxStories.expiresAt, new Date()),
            or(
              eq(qworxStories.visibility, "public"),
              eq(qworxStories.authorId, userId),
            ),
          ),
        );
      if (!story) {
        res.status(404).json({ error: "Story not found" });
        return;
      }
      if (story.authorId === userId) {
        result = { recorded: false };
      } else {
        await db
          .insert(qworxStoryViews)
          .values({ storyId: story.id, viewerId: userId })
          .onConflictDoNothing();
        result = { recorded: true };
      }
    } else if (action === "reportStory") {
      const storyId = text(data.storyId, 50);
      const reason = text(data.reason, 40);
      const allowedReasons = new Set([
        "spam",
        "inappropriate",
        "harassment",
        "other",
      ]);
      if (!storyId || !allowedReasons.has(reason)) {
        res
          .status(400)
          .json({ error: "A story and valid report reason are required" });
        return;
      }
      const [story] = await db
        .select({
          id: qworxStories.id,
          authorId: qworxStories.authorId,
        })
        .from(qworxStories)
        .where(
          and(
            eq(qworxStories.id, storyId),
            gte(qworxStories.expiresAt, new Date()),
            or(
              eq(qworxStories.visibility, "public"),
              eq(qworxStories.authorId, userId),
            ),
          ),
        );
      if (!story || story.authorId === userId) {
        res.status(404).json({ error: "Story not found" });
        return;
      }
      await db
        .insert(qworxStoryReports)
        .values({ storyId: story.id, reporterId: userId, reason })
        .onConflictDoNothing();
      result = { reported: true };
    } else if (action === "generateTransporterCode") {
      const [transporter] = await db
        .select({
          id: qworxProfiles.id,
          role: qworxProfiles.role,
        })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (transporter?.role !== "transporter") {
        res.status(403).json({ error: "Transporter profile required" });
        return;
      }
      let [savedCode] = await db
        .select()
        .from(qworxTransporterCodes)
        .where(eq(qworxTransporterCodes.transporterId, userId));
      if (!savedCode) {
        for (let attempt = 0; attempt < 3 && !savedCode; attempt += 1) {
          const code = `TRN-${randomBytes(4).toString("hex").toUpperCase()}`;
          [savedCode] = await db
            .insert(qworxTransporterCodes)
            .values({
              transporterId: userId,
              code,
            })
            .onConflictDoNothing()
            .returning();
          if (!savedCode) {
            [savedCode] = await db
              .select()
              .from(qworxTransporterCodes)
              .where(eq(qworxTransporterCodes.transporterId, userId));
          }
        }
      }
      if (!savedCode) {
        res
          .status(503)
          .json({ error: "Could not create a transporter link code" });
        return;
      }
      result = { transporterCode: savedCode.code };
    } else if (action === "createTransportTrip") {
      const [requester] = await db
        .select()
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const clientRequestId = text(data.clientRequestId, 40);
      const requestType = text(data.requestType, 20);
      const originWilaya = text(data.originWilaya, 80);
      const destinationWilaya = text(data.destinationWilaya, 80);
      const direction = text(data.direction, 20);
      const requestedDay = text(data.scheduledDay, 20);
      const scheduledDate =
        data.scheduledDate == null ? null : text(data.scheduledDate, 10);
      const scheduledDay =
        requestType === "daily" && scheduledDate && validDateOnly(scheduledDate)
          ? [
              "الأحد",
              "الإثنين",
              "الثلاثاء",
              "الأربعاء",
              "الخميس",
              "الجمعة",
              "السبت",
            ][new Date(`${scheduledDate}T12:00:00.000Z`).getUTCDay()]!
          : requestedDay;
      const itemDescription = text(data.itemDescription, 500);
      const quantity =
        text(
          typeof data.quantity === "number"
            ? String(data.quantity)
            : data.quantity,
          30,
        ) || "1";
      const payer = text(data.payer, 30);
      const collectionMethod = text(data.collectionMethod, 30);
      const payerAllowed =
        requester?.role === "supplier"
          ? ["supplier", "workshop"].includes(payer)
          : ["workshopOwner", "sewing", "showroom"].includes(
                requester?.role ?? "",
              )
            ? ["requester", "receiver"].includes(payer)
            : false;
      const amount = Number(data.agreedAmount ?? 0);
      const transporterCode = text(data.transporterCode, 40).toUpperCase();
      const requestedTransporterId = text(data.transporterId, 255);
      const workshopIdValue = text(data.workshopId, 40);
      const workshopOrderId = text(data.workshopOrderId, 40);
      if (
        !requester ||
        !["supplier", "workshopOwner", "sewing", "showroom"].includes(
          requester.role,
        ) ||
        !payerAllowed ||
        !isUuid(clientRequestId) ||
        !["daily", "weekly"].includes(requestType) ||
        !originWilaya ||
        !destinationWilaya ||
        (requestType === "weekly" && originWilaya === destinationWilaya) ||
        !validTransportDirections.has(direction) ||
        (requestType === "daily" &&
          (!scheduledDate || !validDateOnly(scheduledDate))) ||
        (requestType === "weekly" && !validTransportDays.has(scheduledDay)) ||
        !itemDescription ||
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) <= 0 ||
        !validPayers.has(payer) ||
        !validCollectionMethods.has(collectionMethod) ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > 100_000_000
      ) {
        res
          .status(400)
          .json({ error: "بيانات طلب النقل غير مكتملة أو غير صالحة." });
        return;
      }
      const existingTrip = await db
        .select()
        .from(qworxTransportTrips)
        .where(
          and(
            eq(qworxTransportTrips.requesterId, userId),
            eq(qworxTransportTrips.clientRequestId, clientRequestId),
          ),
        );
      if (existingTrip[0]) {
        result = { trip: existingTrip[0], duplicate: true };
      } else {
        if (transporterCode && requestedTransporterId) {
          res
            .status(400)
            .json({ error: "استخدم كود الربط أو معرّف الناقل، وليس كليهما." });
          return;
        }
        const directCodeRow = transporterCode
          ? (
              await db
                .select()
                .from(qworxTransporterCodes)
                .where(eq(qworxTransporterCodes.code, transporterCode))
            )[0]
          : undefined;
        const directTransporterId =
          directCodeRow?.transporterId ?? (requestedTransporterId || null);
        if (transporterCode && !directTransporterId) {
          res.status(404).json({ error: "كود الناقل غير صحيح." });
          return;
        }
        if (directTransporterId) {
          const [carrier] = await db
            .select({
              role: qworxProfiles.role,
              profileDetails: qworxProfiles.profileDetails,
            })
            .from(qworxProfiles)
            .where(eq(qworxProfiles.id, directTransporterId));
          if (!carrier) {
            res.status(404).json({ error: "حساب الناقل غير موجود." });
            return;
          }
          if (
            carrier.role !== "transporter" ||
            !transporterCanServe(carrier.profileDetails, {
              originWilaya,
              destinationWilaya,
              direction,
            })
          ) {
            res
              .status(409)
              .json({ error: "الناقل غير متاح لاستقبال رحلة مباشرة حالياً." });
            return;
          }
        }
        let linkedWorkshopId: string | null = null;
        if (workshopIdValue) {
          if (!isUuid(workshopIdValue)) {
            res.status(400).json({ error: "معرّف الورشة غير صالح." });
            return;
          }
          const [workshop] = await db
            .select()
            .from(qworxWorkshops)
            .where(eq(qworxWorkshops.id, workshopIdValue));
          if (!workshop) {
            res.status(404).json({ error: "الورشة غير موجودة." });
            return;
          }
          if (
            requester.role === "workshopOwner" &&
            workshop.ownerId !== userId
          ) {
            res
              .status(403)
              .json({ error: "لا تملك صلاحية طلب النقل لهذه الورشة." });
            return;
          }
          if (
            requester.role === "sewing" &&
            (await sewingWorkshopForOwner(userId))?.id !== workshop.id
          ) {
            res
              .status(403)
              .json({ error: "لا تملك صلاحية طلب النقل لهذه الورشة." });
            return;
          }
          if (requester.role === "supplier") {
            const [link] = await db
              .select({ id: qworxWorkshopSuppliers.id })
              .from(qworxWorkshopSuppliers)
              .where(
                and(
                  eq(qworxWorkshopSuppliers.workshopId, workshop.id),
                  eq(qworxWorkshopSuppliers.supplierId, userId),
                ),
              );
            if (!link) {
              res.status(403).json({
                error: "اربط الورشة بحساب المورد قبل تسجيلها في الرحلة.",
              });
              return;
            }
          }
          linkedWorkshopId = workshop.id;
        } else if (requester.role === "workshopOwner") {
          linkedWorkshopId = (await workshopForOwner(userId))?.id ?? null;
        } else if (requester.role === "sewing") {
          linkedWorkshopId = (await sewingWorkshopForOwner(userId))?.id ?? null;
        }
        if (
          requester.role === "supplier" &&
          payer === "workshop" &&
          !linkedWorkshopId
        ) {
          res
            .status(400)
            .json({ error: "اربط الورشة أولاً لتسجيلها كجهة دفع." });
          return;
        }
        if (workshopOrderId) {
          if (!isUuid(workshopOrderId) || !linkedWorkshopId) {
            res.status(400).json({ error: "اربط الطلبية بورشة صحيحة أولاً." });
            return;
          }
          const [order] = await db
            .select({ id: qworxWorkshopOrders.id })
            .from(qworxWorkshopOrders)
            .where(
              and(
                eq(qworxWorkshopOrders.id, workshopOrderId),
                eq(qworxWorkshopOrders.workshopId, linkedWorkshopId),
              ),
            );
          if (!order) {
            res.status(404).json({ error: "الطلبية المرتبطة غير موجودة." });
            return;
          }
        }
        const [createdTrip] = await db.transaction(async (tx) => {
          const [trip] = await tx
            .insert(qworxTransportTrips)
            .values({
              clientRequestId,
              requesterId: userId,
              requesterRole: requester.role,
              requesterName: requester.storeName || requester.name,
              transporterId: directTransporterId,
              workshopId: linkedWorkshopId,
              requestType,
              originWilaya,
              destinationWilaya,
              direction,
              scheduledDay,
              scheduledDate,
              itemDescription,
              quantity,
              payer,
              agreedAmount: amount.toFixed(2),
              collectionMethod,
              collectionStatus: amount > 0 ? "pending" : "not_applicable",
              status: directTransporterId ? "requested" : "available",
              workshopOrderId: workshopOrderId || null,
            })
            .returning();
          await tx.insert(qworxTransportTripEvents).values({
            tripId: trip.id,
            actorId: userId,
            actorName: requester.storeName || requester.name,
            status: trip.status,
            note:
              requestType === "daily"
                ? "طلب نقل سريع"
                : "طلب نقل أسبوعي للصالون",
          });
          if (directTransporterId) {
            await tx.insert(qworxNotifications).values({
              recipientUserId: directTransporterId,
              recipientRole: "transporter",
              actorName: requester.storeName || requester.name,
              kind: "transport_request",
              title: "طلب رحلة مباشرة",
              body: `${originWilaya} ← ${destinationWilaya} · ${itemDescription}`,
              href: "/transporter/trips",
            });
          }
          return [trip];
        });
        result = { trip: createdTrip, duplicate: false };
      }
    } else if (action === "acceptTransportTrip") {
      const [actor] = await db
        .select({
          role: qworxProfiles.role,
          name: qworxProfiles.name,
          profileDetails: qworxProfiles.profileDetails,
        })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      const tripId = text(data.tripId, 40);
      if (actor?.role !== "transporter" || !isUuid(tripId)) {
        res
          .status(actor?.role !== "transporter" ? 403 : 400)
          .json({ error: "ناقل ومعرّف رحلة صالحان مطلوبان." });
        return;
      }
      const accepted = await db.transaction(async (tx) => {
        const [trip] = await tx
          .select()
          .from(qworxTransportTrips)
          .where(eq(qworxTransportTrips.id, tripId))
          .for("update");
        if (
          !trip ||
          !(
            (trip.status === "available" &&
              trip.transporterId === null &&
              transporterCanServe(actor.profileDetails, trip)) ||
            (trip.status === "requested" && trip.transporterId === userId)
          )
        )
          return null;
        const [updated] = await tx
          .update(qworxTransportTrips)
          .set({
            transporterId: userId,
            status: "accepted",
            updatedAt: new Date(),
          })
          .where(eq(qworxTransportTrips.id, trip.id))
          .returning();
        await tx.insert(qworxTransportTripEvents).values({
          tripId: trip.id,
          actorId: userId,
          actorName: actor.name,
          status: "accepted",
          note: "قبل الناقل الرحلة.",
        });
        await tx.insert(qworxNotifications).values({
          recipientUserId: trip.requesterId,
          recipientRole: trip.requesterRole,
          actorName: actor.name,
          kind: "transport_accepted",
          title: "قبل الناقل طلب الرحلة",
          body: `${trip.originWilaya} ← ${trip.destinationWilaya}`,
          href: "/transporter/request",
        });
        return updated;
      });
      if (!accepted) {
        res.status(409).json({ error: "لم تعد هذه الرحلة متاحة للقبول." });
        return;
      }
      result = { trip: accepted };
    } else if (action === "updateTransportTrip") {
      const tripId = text(data.tripId, 40);
      const nextStatus = text(data.status, 24);
      const collectionStatus = text(data.collectionStatus, 24);
      if (
        !isUuid(tripId) ||
        !["ready", "pickedUp", "delivered"].includes(nextStatus)
      ) {
        res.status(400).json({ error: "حالة الرحلة أو معرّفها غير صالح." });
        return;
      }
      const updated = await db.transaction(async (tx) => {
        const [trip] = await tx
          .select()
          .from(qworxTransportTrips)
          .where(eq(qworxTransportTrips.id, tripId))
          .for("update");
        const [actor] = await tx
          .select({
            role: qworxProfiles.role,
            name: qworxProfiles.name,
          })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId));
        if (!trip || !actor) return { kind: "missing" as const };
        const isAssignedTransporter =
          actor.role === "transporter" && trip.transporterId === userId;
        const isRequester = trip.requesterId === userId;
        const allowedTransition =
          (isAssignedTransporter &&
            ((trip.status === "accepted" && nextStatus === "ready") ||
              (trip.status === "ready" && nextStatus === "pickedUp") ||
              (trip.status === "pickedUp" && nextStatus === "delivered"))) ||
          (isRequester &&
            trip.status === "pickedUp" &&
            nextStatus === "delivered");
        if (!allowedTransition) return { kind: "forbidden" as const };
        let nextCollectionStatus = trip.collectionStatus;
        if (nextStatus === "delivered") {
          if (
            Number(trip.agreedAmount) <= 0 ||
            trip.collectionMethod === "none"
          ) {
            nextCollectionStatus = "not_applicable";
          } else if (collectionStatus) {
            if (
              !["cash_collected", "debt", "not_applicable"].includes(
                collectionStatus,
              )
            ) {
              return { kind: "invalid_collection" as const };
            }
            nextCollectionStatus = collectionStatus;
          } else if (trip.collectionMethod === "cash") {
            nextCollectionStatus = "cash_collected";
          } else if (trip.collectionMethod === "debt") {
            nextCollectionStatus = "debt";
          } else {
            return { kind: "collection_required" as const };
          }
        } else if (collectionStatus) {
          return { kind: "invalid_collection" as const };
        }
        const now = new Date();
        const [savedTrip] = await tx
          .update(qworxTransportTrips)
          .set({
            status: nextStatus,
            collectionStatus: nextCollectionStatus,
            deliveredAt: nextStatus === "delivered" ? now : trip.deliveredAt,
            updatedAt: now,
          })
          .where(eq(qworxTransportTrips.id, trip.id))
          .returning();
        await tx.insert(qworxTransportTripEvents).values({
          tripId: trip.id,
          actorId: userId,
          actorName: actor.name,
          status: nextStatus,
          note:
            nextStatus === "ready"
              ? "الحمولة جاهزة للاستلام."
              : nextStatus === "pickedUp"
                ? "تم استلام الحمولة."
                : "تم تأكيد التسليم.",
        });
        const notificationRecipientId = isRequester
          ? trip.transporterId
          : trip.requesterId;
        const notificationRecipientRole = isRequester
          ? "transporter"
          : trip.requesterRole;
        if (notificationRecipientId && notificationRecipientId !== userId) {
          const messages = {
            ready: ["الطلب جاهز للاستلام", "أكد الناقل جاهزية الحمولة."],
            pickedUp: ["تم استلام الحمولة", "بدأت الرحلة نحو وجهتها."],
            delivered: ["اكتمل التسليم", "تم تسليم الحمولة وتحديث سجل الرحلة."],
          } as const;
          const [title, body] = messages[nextStatus];
          await tx.insert(qworxNotifications).values({
            recipientUserId: notificationRecipientId,
            recipientRole: notificationRecipientRole,
            actorName: actor.name,
            kind: `transport_${nextStatus}`,
            title,
            body,
            href:
              notificationRecipientRole === "transporter"
                ? "/transporter/trips"
                : "/transporter/request",
          });
        }
        if (nextStatus === "delivered" && Number(trip.agreedAmount) > 0) {
          const amount = Number(trip.agreedAmount).toFixed(2);
          if (trip.workshopOrderId) {
            await tx
              .update(qworxWorkshopOrders)
              .set({
                transportCostDzd: sql`${qworxWorkshopOrders.transportCostDzd} + ${amount}`,
                updatedAt: now,
              })
              .where(eq(qworxWorkshopOrders.id, trip.workshopOrderId));
          }
          const supplierPays =
            trip.requesterRole === "supplier" &&
            ["supplier", "requester"].includes(trip.payer);
          const workshopPays =
            Boolean(trip.workshopId) &&
            (trip.payer === "workshop" ||
              (["workshopOwner", "sewing"].includes(trip.requesterRole) &&
                trip.payer === "requester"));
          if (supplierPays) {
            if (nextCollectionStatus === "cash_collected") {
              await tx.insert(qworxSupplierMoneyMovements).values({
                supplierId: trip.requesterId,
                kind: "expense",
                amount,
                reason: `تكلفة نقل الرحلة ${trip.id.slice(0, 8)}`,
                referenceType: "transport_trip",
                referenceId: trip.id,
              });
            } else if (nextCollectionStatus === "debt") {
              await tx.insert(qworxSupplierPayables).values({
                supplierId: trip.requesterId,
                providerName: "ناقل",
                amount,
                paidAmount: "0",
                note: `مستحق نقل الرحلة ${trip.id.slice(0, 8)}`,
                dueDate: currentAlgiersDate(),
              });
            }
            if (trip.workshopId && nextCollectionStatus !== "not_applicable") {
              const [workshop] = await tx
                .select({
                  ownerId: qworxWorkshops.ownerId,
                  name: qworxWorkshops.name,
                })
                .from(qworxWorkshops)
                .where(eq(qworxWorkshops.id, trip.workshopId));
              if (workshop) {
                const [workshopOwner] = await tx
                  .select({ role: qworxProfiles.role })
                  .from(qworxProfiles)
                  .where(eq(qworxProfiles.id, workshop.ownerId));
                const invoiceNumber = `TR-${trip.id.slice(0, 8).toUpperCase()}`;
                const [invoice] = await tx
                  .insert(qworxSupplierInvoices)
                  .values({
                    supplierId: trip.requesterId,
                    workshopId: trip.workshopId,
                    invoiceNumber,
                    idempotencyKey: trip.id,
                    customerName: workshop.name,
                    description: `تكلفة نقل: ${trip.itemDescription}`,
                    totalAmount: amount,
                    paidAmount: "0",
                    paymentMode: "credit",
                    dueDate: currentAlgiersDate(),
                  })
                  .onConflictDoNothing()
                  .returning();
                if (invoice) {
                  const [supplierDebt] = await tx
                    .insert(qworxSupplierDebts)
                    .values({
                      supplierId: trip.requesterId,
                      workshopId: trip.workshopId,
                      invoiceId: invoice.id,
                      amount,
                      paidAmount: "0",
                      note: `تكلفة نقل الرحلة ${trip.id.slice(0, 8)}`,
                      dueDate: currentAlgiersDate(),
                    })
                    .returning();
                  const [workshopDebt] = await tx
                    .insert(qworxWorkshopDebts)
                    .values({
                      workshopId: trip.workshopId,
                      counterpartyName: "المورد",
                      counterpartyType: "supplier",
                      direction: "payable",
                      supplierDebtId: supplierDebt.id,
                      invoiceId: invoice.id,
                      amount,
                      paidAmount: "0",
                      dueDate: currentAlgiersDate(),
                      note: `تكلفة نقل الرحلة ${trip.id.slice(0, 8)}`,
                    })
                    .returning();
                  await tx
                    .update(qworxSupplierDebts)
                    .set({ workshopDebtId: workshopDebt.id })
                    .where(eq(qworxSupplierDebts.id, supplierDebt.id));
                  await tx.insert(qworxNotifications).values({
                    recipientUserId: workshop.ownerId,
                    recipientRole: workshopOwner?.role ?? "workshopOwner",
                    actorName: "المورد",
                    kind: "transport_invoice",
                    title: "أضيفت تكلفة نقل إلى دفتر المورد",
                    body: `فاتورة ${invoiceNumber} · ${amount} دج`,
                    href: "/management/finance",
                  });
                }
              }
            }
          } else if (workshopPays && trip.workshopId) {
            if (nextCollectionStatus === "cash_collected") {
              await tx.insert(qworxWorkshopMoneyMovements).values({
                workshopId: trip.workshopId,
                kind: "expense",
                amount,
                reason: `تكلفة نقل الرحلة ${trip.id.slice(0, 8)}`,
                movementDate: currentAlgiersDate(),
                sourceType: "transport_trip",
                sourceId: trip.id,
              });
            } else if (nextCollectionStatus === "debt") {
              await tx.insert(qworxWorkshopDebts).values({
                workshopId: trip.workshopId,
                counterpartyName: "ناقل",
                counterpartyType: "transporter",
                direction: "payable",
                amount,
                paidAmount: "0",
                dueDate: currentAlgiersDate(),
                note: `تكلفة نقل الرحلة ${trip.id.slice(0, 8)}`,
              });
            }
          }
        }
        return { kind: "updated" as const, trip: savedTrip };
      });
      if (updated.kind === "missing") {
        res.status(404).json({ error: "الرحلة غير موجودة." });
        return;
      }
      if (updated.kind === "forbidden") {
        res
          .status(403)
          .json({ error: "لا تملك صلاحية تحديث هذه الرحلة أو انتقالها." });
        return;
      }
      if (updated.kind === "collection_required") {
        res
          .status(400)
          .json({ error: "حدد هل تم القبض نقداً أم سُجل المبلغ كدين." });
        return;
      }
      if (updated.kind === "invalid_collection") {
        res.status(400).json({ error: "حالة التحصيل غير صالحة." });
        return;
      }
      result = { trip: updated.trip };
    } else if (action === "cancelTransportTrip") {
      const tripId = text(data.tripId, 40);
      if (!isUuid(tripId)) {
        res.status(400).json({ error: "معرّف الرحلة غير صالح." });
        return;
      }
      const cancelled = await db.transaction(async (tx) => {
        const [trip] = await tx
          .select()
          .from(qworxTransportTrips)
          .where(eq(qworxTransportTrips.id, tripId))
          .for("update");
        const [actor] = await tx
          .select({ name: qworxProfiles.name })
          .from(qworxProfiles)
          .where(eq(qworxProfiles.id, userId));
        if (!trip || trip.requesterId !== userId || !actor) return null;
        if (["pickedUp", "delivered", "cancelled"].includes(trip.status))
          return "conflict" as const;
        const [savedTrip] = await tx
          .update(qworxTransportTrips)
          .set({
            status: "cancelled",
            updatedAt: new Date(),
          })
          .where(eq(qworxTransportTrips.id, trip.id))
          .returning();
        await tx.insert(qworxTransportTripEvents).values({
          tripId: trip.id,
          actorId: userId,
          actorName: actor.name,
          status: "cancelled",
          note: "ألغى صاحب الطلب الرحلة.",
        });
        if (trip.transporterId) {
          await tx.insert(qworxNotifications).values({
            recipientUserId: trip.transporterId,
            recipientRole: "transporter",
            actorName: actor.name,
            kind: "transport_cancelled",
            title: "أُلغيت الرحلة",
            body: `${trip.originWilaya} ← ${trip.destinationWilaya}`,
            href: "/transporter/trips",
          });
        }
        return savedTrip;
      });
      if (!cancelled) {
        res
          .status(404)
          .json({ error: "الرحلة غير موجودة أو لا تملك صلاحية إلغائها." });
        return;
      }
      if (cancelled === "conflict") {
        res
          .status(409)
          .json({ error: "لا يمكن إلغاء رحلة بدأ استلامها أو انتهت." });
        return;
      }
      result = { trip: cancelled };
    } else if (action === "createSupportRequest") {
      const body = text(data.body, 2000);
      if (body.length < 10) {
        res.status(400).json({
          error: "Please describe the issue in at least 10 characters",
        });
        return;
      }
      const [request] = await db
        .insert(qworxSupportRequests)
        .values({ userId, body })
        .returning();
      result = { request };
    } else if (action === "markNotificationsRead") {
      const [profile] = await db
        .select({ role: qworxProfiles.role })
        .from(qworxProfiles)
        .where(eq(qworxProfiles.id, userId));
      if (!profile) {
        res.status(404).json({ error: "Profile not found" });
        return;
      }
      const notificationId = text(data.notificationId, 80);
      await db
        .update(qworxNotifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(qworxNotifications.recipientUserId, userId),
            eq(qworxNotifications.recipientRole, profile.role),
            isNull(qworxNotifications.readAt),
            ...(notificationId
              ? [eq(qworxNotifications.id, notificationId)]
              : []),
            ...(profile.role === "showroom"
              ? [
                  inArray(qworxNotifications.kind, [
                    "showroom_purchase_order",
                    "showroom_sale_order",
                    "showroom_purchase_status",
                    "new_message",
                    "transport_accepted",
                    "transport_ready",
                    "transport_pickedUp",
                    "transport_delivered",
                    "transport_cancelled",
                  ]),
                ]
              : []),
          ),
        );
      result = { markedRead: true };
    }

    res.json(QworxActionResponse.parse({ ok: true, result }));
  },
);

export default router;
