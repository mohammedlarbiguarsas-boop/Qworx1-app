import { Client } from "@replit/object-storage";
import {
  db,
  pool,
  qworxPostComments,
  qworxPosts,
  qworxProfiles,
  qworxSewingModels,
  qworxSewingOrderSteps,
  qworxSewingOrders,
  qworxSewingWeeklyEntries,
  qworxShowroomInventory,
  qworxShowroomOrders,
  qworxStories,
  qworxSupplierProducts,
  qworxWorkshopModelItems,
  qworxWorkshopMaterialCosts,
  qworxWorkshopModels,
  qworxWorkshopOrderEvents,
  qworxWorkshopOrderMaterials,
  qworxWorkshopOrders,
} from "@workspace/db";
import { setObjectAclPolicy } from "../lib/objectAcl";

const privateObjectDir = process.env.PRIVATE_OBJECT_DIR?.replace(/^\/+|\/+$/g, "");
if (!privateObjectDir) {
  throw new Error("PRIVATE_OBJECT_DIR must be configured");
}

const [bucketName, ...directoryParts] = privateObjectDir.split("/");
if (!bucketName) {
  throw new Error("PRIVATE_OBJECT_DIR must include a bucket name");
}

const directory = directoryParts.join("/");
const uploadsPrefix = `${directory ? `${directory}/` : ""}uploads/`;
const applyChanges = process.argv.includes("--apply");
const referencedObjects = new Set<string>();
const objectPathPattern = /\/objects\/uploads\/[A-Za-z0-9._/-]+/g;
const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
if (!bucketId) {
  throw new Error("DEFAULT_OBJECT_STORAGE_BUCKET_ID must be configured");
}
const objectStorageSdk = new Client({ bucketId });

// The direct GCS client needs an explicit project hint for metadata writes;
// the value is only used if the environment has not already configured one.
process.env.GCLOUD_PROJECT ||= "replit";
const { objectStorageClient } = await import("../lib/objectStorage");

function collectReferencedObjects(value: unknown): void {
  if (typeof value === "string") {
    for (const match of value.matchAll(objectPathPattern)) {
      const objectPath = match[0].replace(/[.,;:!?]+$/, "");
      if (objectPath.startsWith("/objects/uploads/")) {
        referencedObjects.add(objectPath);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectReferencedObjects(entry);
    return;
  }
  if (value && typeof value === "object") {
    for (const entry of Object.values(value)) collectReferencedObjects(entry);
  }
}

async function backfill() {
  const [
    profiles,
    posts,
    comments,
    stories,
    products,
    showroomItems,
    showroomOrders,
    workshopModels,
    workshopModelItems,
    workshopMaterialCosts,
    workshopOrders,
    workshopOrderMaterials,
    workshopOrderEvents,
    sewingModels,
    sewingOrders,
    sewingOrderSteps,
    sewingWeeklyEntries,
  ] =
    await Promise.all([
      db.select({
        avatarUrl: qworxProfiles.avatarUrl,
        coverUrl: qworxProfiles.coverUrl,
        profileDetails: qworxProfiles.profileDetails,
      }).from(qworxProfiles),
      db.select({ mediaUrl: qworxPosts.mediaUrl }).from(qworxPosts),
      db.select({ mediaUrl: qworxPostComments.mediaUrl }).from(qworxPostComments),
      db.select({ mediaUrl: qworxStories.mediaUrl }).from(qworxStories),
      db.select({ mediaUrl: qworxSupplierProducts.mediaUrl }).from(qworxSupplierProducts),
      db.select({ mediaUrl: qworxShowroomInventory.mediaUrl }).from(qworxShowroomInventory),
      db.select().from(qworxShowroomOrders),
      db.select().from(qworxWorkshopModels),
      db.select().from(qworxWorkshopModelItems),
      db.select().from(qworxWorkshopMaterialCosts),
      db.select().from(qworxWorkshopOrders),
      db.select().from(qworxWorkshopOrderMaterials),
      db.select().from(qworxWorkshopOrderEvents),
      db.select().from(qworxSewingModels),
      db.select().from(qworxSewingOrders),
      db.select().from(qworxSewingOrderSteps),
      db.select().from(qworxSewingWeeklyEntries),
    ]);

  for (const profile of profiles) {
    collectReferencedObjects(profile.avatarUrl);
    collectReferencedObjects(profile.coverUrl);
    collectReferencedObjects(profile.profileDetails);
  }
  const otherRows = [
    ...posts,
    ...comments,
    ...stories,
    ...products,
    ...showroomItems,
    ...showroomOrders,
    ...workshopModels,
    ...workshopModelItems,
    ...workshopMaterialCosts,
    ...workshopOrders,
    ...workshopOrderMaterials,
    ...workshopOrderEvents,
    ...sewingModels,
    ...sewingOrders,
    ...sewingOrderSteps,
    ...sewingWeeklyEntries,
  ];
  for (const row of otherRows) {
    collectReferencedObjects(row);
  }

  const listing = await objectStorageSdk.list({ prefix: uploadsPrefix });
  if (!listing.ok) {
    throw new Error(`Failed to list App Storage uploads: ${listing.error.message}`);
  }
  const files = listing.value;
  files.sort((left, right) => left.name.localeCompare(right.name));
  let promoted = 0;
  let keptPrivate = 0;
  let ownerlessLegacyObjects = 0;
  const privateSamples: string[] = [];

  for (const file of files) {
    const relativePath = file.name.slice(uploadsPrefix.length);
    const objectPath = `/objects/uploads/${relativePath}`;
    const pathSegments = relativePath.split("/").filter(Boolean);
    const owner = pathSegments.length > 1 ? pathSegments[0] : "";
    if (pathSegments.length === 1) ownerlessLegacyObjects += 1;
    const safeOwner = owner && /^[A-Za-z0-9_-]+$/.test(owner) ? owner : "";
    const isReferencedMedia = referencedObjects.has(objectPath);
    const visibility = isReferencedMedia ? "authenticated" : "private";

    if (isReferencedMedia) promoted += 1;
    else {
      keptPrivate += 1;
      if (privateSamples.length < 20) privateSamples.push(objectPath);
    }

    if (applyChanges) {
      const file = objectStorageClient.bucket(bucketName).file(
        `${uploadsPrefix}${relativePath}`,
      );
      await setObjectAclPolicy(file, { owner: safeOwner, visibility });
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        scanned: files.length,
        referencesFound: referencedObjects.size,
        referencedMediaForSignedInUsers: promoted,
        unreferencedObjectsKeptPrivate: keptPrivate,
        ownerlessLegacyObjects,
        unreferencedPrivateSamples: privateSamples,
      },
      null,
      2,
    ),
  );
}

try {
  await backfill();
} finally {
  await pool.end();
}
