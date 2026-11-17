import { getAuth } from "@clerk/express";
import { and, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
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
  qworxPosts,
  qworxProfiles,
  qworxReviews,
  qworxTasks,
  qworxWorkshops,
} from "@workspace/db";
import { QworxActionBody, QworxActionResponse, GetQworxStateResponse } from "@workspace/api-zod";

const router: IRouter = Router();
const stages = new Set(["carcass", "foam", "upholstery", "assembly", "ready"]);
const text = (value: unknown, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

router.get("/qworx/notifications", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const notifications = await db.select().from(qworxNotifications)
    .where(eq(qworxNotifications.userId, userId))
    .orderBy(desc(qworxNotifications.createdAt)).limit(30);
  res.json({ notifications });
});

function currentWeekStart() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const value = (key: string) => Number(parts.find((part) => part.type === key)?.value);
  const year = value("year");
  const month = value("month");
  const day = value("day");
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return new Date(Date.UTC(year, month - 1, day - ((weekday + 1) % 7), -1));
}

async function workshopForOwner(ownerId: string) {
  const [workshop] = await db.select().from(qworxWorkshops).where(eq(qworxWorkshops.ownerId, ownerId));
  return workshop;
}

router.get("/qworx/state", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }

  const requestedProfile = text(req.query.profileId);
  if (requestedProfile && requestedProfile !== userId) {
    const [profile] = await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, requestedProfile));
    if (!profile || profile.role !== "worker") {
      res.status(404).json({ error: "Worker profile not found" });
      return;
    }
    const [posts, reviews] = await Promise.all([
      db.select().from(qworxPosts).where(eq(qworxPosts.workerId, requestedProfile)).orderBy(desc(qworxPosts.createdAt)),
      db.select().from(qworxReviews).where(eq(qworxReviews.workerId, requestedProfile)).orderBy(desc(qworxReviews.createdAt)),
    ]);
    const memberships = await db.select({ workshopId: qworxMemberships.workshopId, joinedAt: qworxMemberships.joinedAt })
      .from(qworxMemberships).where(eq(qworxMemberships.workerId, requestedProfile));
    const workshopIds = memberships.map((item) => item.workshopId);
    const workshops = workshopIds.length
      ? await db.select().from(qworxWorkshops).where(inArray(qworxWorkshops.id, workshopIds))
      : [];
    res.json(GetQworxStateResponse.parse({ profile, posts, reviews, relations: workshops }));
    return;
  }

  const [profile] = await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId));
  const workshop = await workshopForOwner(userId);
  const workerDirectory = profile?.role === "workshopOwner"
    ? await db.select({ id: qworxProfiles.id, name: qworxProfiles.name })
        .from(qworxProfiles).where(eq(qworxProfiles.role, "worker"))
        .orderBy(desc(qworxProfiles.updatedAt)).limit(100)
    : [];
  const memberships = await db.select().from(qworxMemberships).where(eq(qworxMemberships.workerId, userId));
  const memberWorkshopIds = memberships.map((item) => item.workshopId);
  const ownTasks = workshop
    ? await db.select().from(qworxTasks).where(eq(qworxTasks.workshopId, workshop.id)).orderBy(desc(qworxTasks.createdAt))
    : [];
  const availableTasks = memberWorkshopIds.length
    ? await db.select().from(qworxTasks).where(and(
        inArray(qworxTasks.workshopId, memberWorkshopIds),
        eq(qworxTasks.status, "available"),
      )).orderBy(desc(qworxTasks.createdAt))
    : [];
  const workerTasks = await db.select().from(qworxTasks).where(eq(qworxTasks.workerId, userId)).orderBy(desc(qworxTasks.createdAt));
  const relations = workshop
    ? await db.select({ profile: qworxProfiles, membership: qworxMemberships })
        .from(qworxMemberships)
        .innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxMemberships.workerId))
        .where(eq(qworxMemberships.workshopId, workshop.id))
    : await Promise.all(memberships.map(async (membership) => {
        const [item] = await db.select().from(qworxWorkshops).where(eq(qworxWorkshops.id, membership.workshopId));
        return item ? { workshop: item, membership } : null;
      })).then((items) => items.filter(Boolean));
  const posts = profile?.role === "worker"
    ? await db.select().from(qworxPosts).where(eq(qworxPosts.workerId, userId)).orderBy(desc(qworxPosts.createdAt))
    : [];
  const applications = await db.select().from(qworxApplications).where(eq(qworxApplications.workerId, userId)).orderBy(desc(qworxApplications.createdAt));
  const payrollSource = profile?.role === "workshopOwner" ? ownTasks : workerTasks;
  const payroll = payrollSource.filter((task) =>
    task.status === "completed" && task.completedAt && task.completedAt >= currentWeekStart() && !task.settledAt,
  );
  const inventory = workshop
    ? await db.select().from(qworxInventoryItems).where(eq(qworxInventoryItems.workshopId, workshop.id))
    : [];
  const inventoryMovements = workshop
    ? await db.select().from(qworxInventoryMovements).where(eq(qworxInventoryMovements.workshopId, workshop.id))
      .orderBy(desc(qworxInventoryMovements.createdAt)).limit(30)
    : [];
  const purchaseOrders = workshop
    ? await db.select().from(qworxPurchaseOrders).where(eq(qworxPurchaseOrders.workshopId, workshop.id)).orderBy(desc(qworxPurchaseOrders.createdAt))
    : [];
  const supplierOrders = profile?.role === "supplier"
    ? await db.select({
        id: qworxPurchaseOrders.id,
        workshopId: qworxPurchaseOrders.workshopId,
        supplierId: qworxPurchaseOrders.supplierId,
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
        .innerJoin(qworxWorkshops, eq(qworxWorkshops.id, qworxPurchaseOrders.workshopId))
        .where(eq(qworxPurchaseOrders.supplierId, userId))
        .orderBy(desc(qworxPurchaseOrders.createdAt))
    : [];
  const supplierOffers = profile?.role === "workshopOwner"
    ? await db.select().from(qworxSupplierOffers).orderBy(desc(qworxSupplierOffers.createdAt))
    : [];

  res.json(GetQworxStateResponse.parse({
    profile: profile ?? null,
    workshop: workshop ?? null,
    relations,
    tasks: profile?.role === "workshopOwner" ? ownTasks : workerTasks,
    availableTasks,
    applications,
    posts,
    payroll,
    workerDirectory,
    inventory,
    inventoryMovements,
    purchaseOrders,
    supplierOrders,
    supplierOffers,
  }));
});

router.post("/qworx/state", async (req, res): Promise<void> => {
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
    const role = data.role === "workshopOwner" || data.role === "worker" || data.role === "supplier" ? data.role : null;
    const name = text(data.name, 100);
    if (!role || !name) {
      res.status(400).json({ error: "Role and name are required" });
      return;
    }
    const profile = {
      id: userId,
      role,
      name,
      bio: text(data.bio, 800),
      city: text(data.city, 100),
      specialties: Array.isArray(data.specialties) ? data.specialties.filter((item): item is string => typeof item === "string").slice(0, 12) : [],
      updatedAt: new Date(),
    };
    const [saved] = await db.insert(qworxProfiles).values(profile).onConflictDoUpdate({
      target: qworxProfiles.id,
      set: { role, name, bio: profile.bio, city: profile.city, specialties: profile.specialties, updatedAt: profile.updatedAt },
    }).returning();
    result = { profile: saved };
  } else if (action === "createWorkshop") {
    const [profile] = await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId));
    if (profile?.role !== "workshopOwner") {
      res.status(403).json({ error: "Workshop owner profile required" });
      return;
    }
    const name = text(data.name, 120) || profile.name;
    const [workshop] = await db.insert(qworxWorkshops).values({ ownerId: userId, name }).onConflictDoUpdate({
      target: qworxWorkshops.ownerId,
      set: { name },
    }).returning();
    result = { workshop };
  } else if (action === "createInvite") {
    const workshop = await workshopForOwner(userId);
    if (!workshop) {
      res.status(400).json({ error: "Create a workshop first" });
      return;
    }
    const token = randomBytes(18).toString("base64url");
    const workerId = text(data.workerId, 100) || null;
    const [worker] = workerId
      ? await db.select().from(qworxProfiles).where(and(eq(qworxProfiles.id, workerId), eq(qworxProfiles.role, "worker")))
      : [];
    if (workerId && !worker) {
      res.status(404).json({ error: "Worker not found" });
      return;
    }
    const [invite] = await db.insert(qworxInvites).values({
      token,
      workshopId: workshop.id,
      workerId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }).returning();
    if (worker) {
      await db.insert(qworxNotifications).values({
        userId: worker.id,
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
      res.status(400).json({ error: "Join code and worker name are required" });
      return;
    }
    const joined = await db.transaction(async (tx) => {
      const [invite] = await tx.select().from(qworxInvites).where(eq(qworxInvites.token, token));
      if (!invite || invite.expiresAt < new Date() || (invite.usedBy && invite.usedBy !== userId) || (invite.workerId && invite.workerId !== userId)) return null;
      await tx.insert(qworxProfiles).values({ id: userId, role: "worker", name })
        .onConflictDoUpdate({ target: qworxProfiles.id, set: { role: "worker", name, updatedAt: new Date() } });
      await tx.insert(qworxMemberships).values({ workshopId: invite.workshopId, workerId: userId }).onConflictDoNothing();
      await tx.update(qworxInvites).set({ usedBy: userId }).where(eq(qworxInvites.token, token));
      const [workshop] = await tx.select().from(qworxWorkshops).where(eq(qworxWorkshops.id, invite.workshopId));
      return workshop;
    });
    if (!joined) {
      res.status(404).json({ error: "Invite is invalid, expired, or already used" });
      return;
    }
    await db.insert(qworxNotifications).values({
      userId: joined.ownerId,
      actorName: name,
      kind: "worker_joined",
      title: "انضم حرفي جديد",
      body: `${name} انضم إلى ورشتك عبر رمز QR.`,
      href: "/management/workers",
    });
    result = { workshop: joined };
  } else if (action === "apply") {
    const opportunityId = text(data.opportunityId, 120);
    const applicantName = text(data.applicantName, 100);
    const specialty = text(data.specialty, 50);
    const message = text(data.message, 1000);
    const [profile] = await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId));
    if (!opportunityId || !applicantName || !specialty || !message || profile?.role !== "worker") {
      res.status(400).json({ error: "Worker profile, opportunity, name, specialty, and message are required" });
      return;
    }
    const [inserted] = await db.insert(qworxApplications).values({
      opportunityId, workerId: userId, applicantName, specialty, message,
    }).onConflictDoNothing().returning();
    const [application] = inserted ? [inserted] : await db.select().from(qworxApplications).where(and(
      eq(qworxApplications.workerId, userId),
      eq(qworxApplications.opportunityId, opportunityId),
    ));
    if (inserted) {
      const owners = await db.select({ id: qworxWorkshops.ownerId, name: qworxProfiles.name })
        .from(qworxWorkshops).innerJoin(qworxProfiles, eq(qworxProfiles.id, qworxWorkshops.ownerId));
      if (owners.length) {
        await db.insert(qworxNotifications).values(owners.map((owner) => ({
          userId: owner.id,
          actorName: applicantName,
          kind: "new_application",
          title: "تقديم حرفي جديد",
          body: `قدّم ${applicantName} عبر سوق العمل: ${specialty}.`,
          href: "/management/workers",
        })));
      }
    }
    result = { application };
  } else if (action === "createTask") {
    const workshop = await workshopForOwner(userId);
    const title = text(data.title, 140);
    const stage = text(data.stage, 30);
    const payDzd = Number(data.payDzd);
    if (!workshop || !title || !stages.has(stage) || !Number.isSafeInteger(payDzd) || payDzd < 0) {
      res.status(400).json({ error: "Workshop, task title, stage, and non-negative pay are required" });
      return;
    }
    const [task] = await db.insert(qworxTasks).values({ workshopId: workshop.id, title, stage, payDzd }).returning();
    const members = await db.select({ workerId: qworxMemberships.workerId }).from(qworxMemberships)
      .where(eq(qworxMemberships.workshopId, workshop.id));
    if (members.length) {
      await db.insert(qworxNotifications).values(members.map(({ workerId }) => ({
        userId: workerId,
        actorName: workshop.name,
        kind: "new_work",
        title: "عمل جديد في سوق الورشة",
        body: `أضيفت القطعة «${title}» إلى سوق العمل.`,
        href: "/artisan/market",
      })));
    }
    result = { task };
  } else if (action === "claimTask") {
    const taskId = text(data.taskId, 50);
    const [membership] = await db.select().from(qworxMemberships).innerJoin(qworxTasks, eq(qworxMemberships.workshopId, qworxTasks.workshopId))
      .where(and(eq(qworxMemberships.workerId, userId), eq(qworxTasks.id, taskId)));
    if (!membership) {
      res.status(404).json({ error: "Task or workshop membership not found" });
      return;
    }
    const [task] = await db.update(qworxTasks).set({ workerId: userId, status: "inProgress" })
      .where(and(eq(qworxTasks.id, taskId), eq(qworxTasks.status, "available"))).returning();
    if (!task) {
      res.status(409).json({ error: "This task was already taken" });
      return;
    }
    result = { task };
  } else if (action === "completeTask") {
    const taskId = text(data.taskId, 50);
    const [ownedTask] = await db.select().from(qworxTasks).where(and(
      eq(qworxTasks.id, taskId), eq(qworxTasks.workerId, userId), eq(qworxTasks.status, "inProgress"),
    ));
    const [workshop] = ownedTask
      ? await db.select().from(qworxWorkshops).where(eq(qworxWorkshops.id, ownedTask.workshopId))
      : [];
    const [task] = await db.update(qworxTasks).set({ status: "completed", completedAt: new Date(), stage: "ready" })
      .where(and(eq(qworxTasks.id, taskId), eq(qworxTasks.workerId, userId), eq(qworxTasks.status, "inProgress"))).returning();
    if (!task) {
      res.status(404).json({ error: "Active task not found" });
      return;
    }
    if (workshop) {
      const [worker] = await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId));
      await db.insert(qworxNotifications).values({
        userId: workshop.ownerId,
        actorName: worker?.name ?? "حرفي",
        kind: "task_completed",
        title: "تحديث في خط الإنتاج",
        body: `أكمل ${worker?.name ?? "الحرفي"} المرحلة في القطعة «${task.title}».`,
        href: "/management/orders",
      });
    }
    result = { task };
  } else if (action === "publishPost") {
    const caption = text(data.caption, 1000);
    const mediaUrl = text(data.mediaUrl, 2000) || null;
    const mediaType = data.mediaType === "video" ? "video" : "photo";
    const [post] = await db.insert(qworxPosts).values({ workerId: userId, caption, mediaUrl, mediaType }).returning();
    result = { post };
  } else if (action === "reviewWorker") {
    const workshopId = text(data.workshopId, 50);
    const workerId = text(data.workerId, 100);
    const rating = Number(data.rating);
    const comment = text(data.comment, 1000);
    const [membership] = await db.select().from(qworxMemberships).where(and(
      eq(qworxMemberships.workshopId, workshopId),
      eq(qworxMemberships.workerId, workerId),
    ));
    const [workshop] = await db.select().from(qworxWorkshops).where(eq(qworxWorkshops.ownerId, userId));
    if (!membership || workshop?.id !== workshopId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Only a workshop member may be reviewed by its owner" });
      return;
    }
    const [review] = await db.insert(qworxReviews).values({ workshopId, workerId, reviewerId: userId, rating, comment }).returning();
    result = { review };
  } else if (action === "settlePayroll") {
    const workshop = await workshopForOwner(userId);
    const workerId = text(data.workerId, 100);
    const [membership] = workshop ? await db.select().from(qworxMemberships).where(and(
      eq(qworxMemberships.workshopId, workshop.id),
      eq(qworxMemberships.workerId, workerId),
    )) : [];
    if (!workshop || !membership) {
      res.status(404).json({ error: "Workshop member not found" });
      return;
    }
    const settled = await db.update(qworxTasks).set({ settledAt: new Date() }).where(and(
      eq(qworxTasks.workshopId, workshop.id),
      eq(qworxTasks.workerId, workerId),
      eq(qworxTasks.status, "completed"),
      gte(qworxTasks.completedAt, currentWeekStart()),
      isNull(qworxTasks.settledAt),
    )).returning({ payDzd: qworxTasks.payDzd });
    result = { settledCount: settled.length, totalDzd: settled.reduce((sum, task) => sum + task.payDzd, 0) };
  } else if (action === "addInventoryItem") {
    const workshop = await workshopForOwner(userId);
    const name = text(data.name, 100);
    const category = text(data.category, 40);
    const unit = text(data.unit, 20);
    const quantity = Number(data.quantity);
    const minimumQuantity = Number(data.minimumQuantity);
    if (!workshop || !name || !["fabric", "foam", "wood", "accessories"].includes(category) ||
      !["meter", "board", "box", "piece", "kg"].includes(unit) ||
      !Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(minimumQuantity) || minimumQuantity < 0) {
      res.status(400).json({ error: "Valid workshop inventory details are required" });
      return;
    }
    const [item] = await db.insert(qworxInventoryItems).values({
      workshopId: workshop.id, name, category, unit,
      quantity: quantity.toFixed(2), minimumQuantity: minimumQuantity.toFixed(2),
    }).returning();
    if (quantity > 0) {
      await db.insert(qworxInventoryMovements).values({
        workshopId: workshop.id, itemId: item.id, kind: "initial", quantity: quantity.toFixed(2),
        note: "الرصيد الافتتاحي",
      });
    }
    if (quantity <= minimumQuantity) {
      await db.insert(qworxNotifications).values({
        userId, actorName: workshop.name, kind: "low_inventory",
        title: "مخزون منخفض", body: `المادة «${name}» وصلت إلى حد التنبيه.`,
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
    const [current] = workshop && Number.isFinite(amount) && amount > 0
      ? await db.select().from(qworxInventoryItems).where(and(
          eq(qworxInventoryItems.id, itemId), eq(qworxInventoryItems.workshopId, workshop.id),
        ))
      : [];
    if (!workshop || !current || !Number.isFinite(amount) || amount <= 0) {
      res.status(404).json({ error: "Inventory item not found or quantity is invalid" });
      return;
    }
    const delta = kind === "consumption" ? -amount : amount;
    const [item] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(qworxInventoryItems).set({
        quantity: sql`${qworxInventoryItems.quantity} + ${delta}`,
      }).where(and(
        eq(qworxInventoryItems.id, itemId), eq(qworxInventoryItems.workshopId, workshop.id),
        sql`${qworxInventoryItems.quantity} + ${delta} >= 0`,
      )).returning();
      if (!updated) return [];
      await tx.insert(qworxInventoryMovements).values({
        workshopId: workshop.id, itemId, kind, quantity: amount.toFixed(2), note,
      });
      if (Number(current.quantity) > Number(current.minimumQuantity) &&
        Number(updated.quantity) <= Number(updated.minimumQuantity)) {
        await tx.insert(qworxNotifications).values({
          userId, actorName: workshop.name, kind: "low_inventory",
          title: "مخزون منخفض", body: `المادة «${updated.name}» وصلت إلى حد التنبيه.`,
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
    const [offer] = workshop ? await db.select().from(qworxSupplierOffers).where(eq(qworxSupplierOffers.id, offerId)) : [];
    const [item] = workshop && itemId ? await db.select().from(qworxInventoryItems).where(and(
      eq(qworxInventoryItems.id, itemId), eq(qworxInventoryItems.workshopId, workshop.id),
    )) : [];
    if (!workshop || !offer || !Number.isFinite(quantity) || quantity <= 0 || (itemId && !item)) {
      res.status(400).json({ error: "Valid supplier offer and quantity are required" });
      return;
    }
    const totalPrice = Number(offer.unitPrice) * quantity;
    const [order] = await db.insert(qworxPurchaseOrders).values({
      workshopId: workshop.id, supplierId: offer.supplierId, supplierName: offer.supplierName,
      materialName: offer.materialName, category: offer.category, unit: offer.unit, itemId: item?.id ?? null,
      quantity: quantity.toFixed(2), totalPrice: totalPrice.toFixed(2), commissionAmount: "0",
    }).returning();
    result = { order };
  } else if (action === "updatePurchaseOrderStatus") {
    const workshop = await workshopForOwner(userId);
    const orderId = text(data.orderId, 50);
    const status = data.status === "confirmed" ? "confirmed" : data.status === "received" ? "received" : "";
    if (!workshop || !status) {
      res.status(400).json({ error: "Valid order status is required" });
      return;
    }
    const updatedOrder = await db.transaction(async (tx) => {
      const [order] = await tx.select().from(qworxPurchaseOrders).where(and(
        eq(qworxPurchaseOrders.id, orderId),
      ));
      const [actor] = await tx.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId));
      const isOwner = !!workshop && order?.workshopId === workshop.id;
      const isSupplier = actor?.role === "supplier" && order?.supplierId === userId;
      if (!order || (status === "confirmed" && (!isSupplier || order.status !== "pending")) ||
        (status === "received" && (!isOwner || order.status !== "confirmed"))) return null;
      const [updated] = await tx.update(qworxPurchaseOrders).set({
        status, receivedAt: status === "received" ? new Date() : null,
      }).where(and(
        eq(qworxPurchaseOrders.id, order.id),
        eq(qworxPurchaseOrders.status, status === "confirmed" ? "pending" : "confirmed"),
      )).returning();
      if (!updated) return null;
      if (status === "received") {
        let [item] = order.itemId
          ? await tx.select().from(qworxInventoryItems).where(and(
              eq(qworxInventoryItems.id, order.itemId), eq(qworxInventoryItems.workshopId, workshop.id),
            ))
          : await tx.select().from(qworxInventoryItems).where(and(
              eq(qworxInventoryItems.workshopId, workshop.id),
              eq(qworxInventoryItems.name, order.materialName),
              eq(qworxInventoryItems.category, order.category),
            )).limit(1);
        if (item) {
          [item] = await tx.update(qworxInventoryItems).set({
            quantity: sql`${qworxInventoryItems.quantity} + ${order.quantity}`,
          }).where(eq(qworxInventoryItems.id, item.id)).returning();
        } else {
          [item] = await tx.insert(qworxInventoryItems).values({
            workshopId: workshop.id, name: order.materialName, category: order.category,
            unit: order.unit, quantity: order.quantity, minimumQuantity: "0",
          }).returning();
        }
        await tx.insert(qworxInventoryMovements).values({
          workshopId: workshop.id, itemId: item.id, kind: "purchase", quantity: order.quantity,
          note: `استلام طلبية من ${order.supplierName}`,
        });
      }
      return updated;
    });
    if (!updatedOrder) {
      res.status(409).json({ error: "Order cannot move to this status" });
      return;
    }
    result = { order: updatedOrder };
  } else if (action === "publishSupplierOffer") {
    const profile = (await db.select().from(qworxProfiles).where(eq(qworxProfiles.id, userId)))[0];
    const materialName = text(data.materialName, 100);
    const category = text(data.category, 40);
    const unit = text(data.unit, 20);
    const unitPrice = Number(data.unitPrice);
    if (profile?.role !== "supplier" || !materialName ||
      !["fabric", "foam", "wood", "accessories"].includes(category) ||
      !["meter", "board", "box", "piece", "kg"].includes(unit) ||
      !Number.isFinite(unitPrice) || unitPrice < 0) {
      res.status(400).json({ error: "Valid supplier profile and offer details are required" });
      return;
    }
    const [offer] = await db.insert(qworxSupplierOffers).values({
      supplierId: userId, supplierName: profile.name, materialName, category, unit,
      unitPrice: unitPrice.toFixed(2),
    }).returning();
    result = { offer };
  } else if (action === "markNotificationsRead") {
    await db.update(qworxNotifications).set({ readAt: new Date() })
      .where(and(eq(qworxNotifications.userId, userId), isNull(qworxNotifications.readAt)));
    result = { markedRead: true };
  }

  res.json(QworxActionResponse.parse({ ok: true, result }));
});

export default router;
