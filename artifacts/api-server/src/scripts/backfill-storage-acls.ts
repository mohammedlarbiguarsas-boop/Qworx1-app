import {
  db,
  pool,
  qworxPostComments,
  qworxPosts,
  qworxProfiles,
  qworxShowroomInventory,
  qworxStories,
  qworxSupplierProducts,
} from "@workspace/db";
import { objectStorageClient } from "../lib/objectStorage";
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

function addReferencedObject(value: unknown) {
  if (typeof value === "string" && value.startsWith("/objects/uploads/")) {
    referencedObjects.add(value);
  }
}

async function backfill() {
  const [profiles, posts, comments, stories, products, showroomItems] =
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
    ]);

  for (const profile of profiles) {
    addReferencedObject(profile.avatarUrl);
    addReferencedObject(profile.coverUrl);
    const publicWorks = profile.profileDetails?.publicWorks;
    if (Array.isArray(publicWorks)) {
      for (const work of publicWorks) {
        if (work && typeof work === "object") {
          addReferencedObject((work as Record<string, unknown>).mediaUrl);
        }
      }
    }
  }
  for (const row of [...posts, ...comments, ...stories, ...products, ...showroomItems]) {
    addReferencedObject(row.mediaUrl);
  }

  const bucket = objectStorageClient.bucket(bucketName);
  const [files] = await bucket.getFiles({ prefix: uploadsPrefix });
  let promoted = 0;
  let keptPrivate = 0;

  for (const file of files) {
    const relativePath = file.name.slice(uploadsPrefix.length);
    const objectPath = `/objects/uploads/${relativePath}`;
    const owner = relativePath.split("/")[0] ?? "";
    const safeOwner = /^[A-Za-z0-9_-]+$/.test(owner) ? owner : "";
    const isReferencedMedia = referencedObjects.has(objectPath);
    const visibility = isReferencedMedia ? "authenticated" : "private";

    if (isReferencedMedia) promoted += 1;
    else keptPrivate += 1;

    if (applyChanges) {
      await setObjectAclPolicy(file, { owner: safeOwner, visibility });
    }
  }

  console.log(
    JSON.stringify({
      mode: applyChanges ? "apply" : "dry-run",
      scanned: files.length,
      referencedMediaForSignedInUsers: promoted,
      unreferencedObjectsKeptPrivate: keptPrivate,
    }),
  );
}

try {
  await backfill();
} finally {
  await pool.end();
}
