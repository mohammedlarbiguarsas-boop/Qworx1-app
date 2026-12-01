import assert from "node:assert/strict";
import test from "node:test";

import {
  canAccessObject,
  ObjectPermission,
} from "../src/lib/objectAcl.ts";
import {
  getPrivateObjectAccessStatus,
  getAllowedUploadMaxBytes,
  isInlineMediaType,
  validateServedObjectMetadata,
  validateUploadMetadata,
} from "../src/lib/storagePolicy.ts";

function privateObjectWithOwner(owner) {
  return {
    async getMetadata() {
      return [
        {
          metadata: {
            "custom:aclPolicy": JSON.stringify({
              owner,
              visibility: "private",
            }),
          },
        },
      ];
    },
  };
}

test("a signed-in non-owner is denied private object reads with 403", async () => {
  const file = privateObjectWithOwner("owner-user");
  const allowed = await canAccessObject({
    userId: "other-user",
    objectFile: file,
    requestedPermission: ObjectPermission.READ,
  });

  assert.equal(allowed, false);
  assert.equal(getPrivateObjectAccessStatus("other-user", allowed), 403);
});

test("private object owner is allowed and unauthenticated requests remain 401", async () => {
  const file = privateObjectWithOwner("owner-user");
  const allowed = await canAccessObject({
    userId: "owner-user",
    objectFile: file,
    requestedPermission: ObjectPermission.READ,
  });

  assert.equal(allowed, true);
  assert.equal(getPrivateObjectAccessStatus("owner-user", allowed), 200);
  assert.equal(getPrivateObjectAccessStatus(undefined, false), 401);
});

test("upload MIME allowlist excludes SVG and applies format size limits", () => {
  assert.equal(validateUploadMetadata("image/jpeg", 1000).valid, true);
  assert.equal(validateUploadMetadata("image/heic", 1000).valid, true);
  assert.equal(validateUploadMetadata("image/svg+xml", 1000).valid, false);
  assert.equal(validateUploadMetadata("image/svg+xml", 1000).statusCode, 415);
  assert.equal(validateUploadMetadata("image/png", 100_000_001).statusCode, 413);
  assert.equal(getAllowedUploadMaxBytes("video/mp4"), 30_000_000);
  assert.equal(getAllowedUploadMaxBytes("audio/ogg"), 15_000_000);
});

test("served-object validation enforces stored metadata and safe inline policy", () => {
  assert.equal(validateServedObjectMetadata("image/png", 1024, true).valid, true);
  assert.equal(validateServedObjectMetadata("image/svg+xml", 1024, true).statusCode, 415);
  assert.equal(validateServedObjectMetadata("image/jpeg", 100_000_001, true).statusCode, 413);
  assert.equal(isInlineMediaType("image/webp"), true);
  assert.equal(isInlineMediaType("image/svg+xml"), false);
  assert.equal(isInlineMediaType("application/pdf"), false);
});
