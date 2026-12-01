export const MAX_IMAGE_BYTES = 100_000_000;
export const MAX_VIDEO_BYTES = 30_000_000;
export const MAX_AUDIO_BYTES = 15_000_000;
export const MAX_OTHER_OBJECT_BYTES = 100_000_000;

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
]);

export const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
]);

export type ObjectMetadataValidation =
  | { valid: true; contentType: string; size: number }
  | { valid: false; statusCode: 413 | 415; error: string };

function normalizeContentType(contentType: unknown): string | null {
  if (typeof contentType !== "string") return null;
  const normalized = contentType.trim().toLowerCase();
  return /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(normalized)
    ? normalized
    : null;
}

export function getAllowedUploadMaxBytes(contentType: unknown): number | null {
  const normalized = normalizeContentType(contentType);
  if (!normalized) return null;
  if (ALLOWED_IMAGE_TYPES.has(normalized)) return MAX_IMAGE_BYTES;
  if (ALLOWED_VIDEO_TYPES.has(normalized)) return MAX_VIDEO_BYTES;
  if (ALLOWED_AUDIO_TYPES.has(normalized)) return MAX_AUDIO_BYTES;
  return null;
}

export function validateUploadMetadata(
  contentType: unknown,
  size: unknown,
): ObjectMetadataValidation {
  const normalizedContentType = normalizeContentType(contentType);
  const maxBytes = getAllowedUploadMaxBytes(normalizedContentType);
  if (!normalizedContentType || maxBytes === null) {
    return {
      valid: false,
      statusCode: 415,
      error: "Unsupported media content type",
    };
  }

  const numericSize = typeof size === "number" ? size : Number(size);
  if (!Number.isSafeInteger(numericSize) || numericSize <= 0 || numericSize > maxBytes) {
    return {
      valid: false,
      statusCode: 413,
      error: "Object size is invalid or exceeds the allowed limit",
    };
  }

  return { valid: true, contentType: normalizedContentType, size: numericSize };
}

export function validateServedObjectMetadata(
  contentType: unknown,
  size: unknown,
  requireUploadType = false,
): ObjectMetadataValidation {
  const normalizedContentType = normalizeContentType(contentType);
  if (!normalizedContentType) {
    return {
      valid: false,
      statusCode: 415,
      error: "Object has an invalid content type",
    };
  }

  const mediaLimit = getAllowedUploadMaxBytes(normalizedContentType);
  if (requireUploadType && mediaLimit === null) {
    return {
      valid: false,
      statusCode: 415,
      error: "Object content type is not allowed",
    };
  }

  const numericSize = typeof size === "number" ? size : Number(size);
  const maxBytes = mediaLimit ?? MAX_OTHER_OBJECT_BYTES;
  if (!Number.isSafeInteger(numericSize) || numericSize < 0 || numericSize > maxBytes) {
    return {
      valid: false,
      statusCode: 413,
      error: "Object size is invalid or exceeds the allowed limit",
    };
  }

  return { valid: true, contentType: normalizedContentType, size: numericSize };
}

export function isInlineMediaType(contentType: string): boolean {
  return (
    ALLOWED_IMAGE_TYPES.has(contentType) ||
    ALLOWED_VIDEO_TYPES.has(contentType) ||
    ALLOWED_AUDIO_TYPES.has(contentType)
  );
}

export function getPrivateObjectAccessStatus(
  userId: string | undefined,
  canAccess: boolean,
): 200 | 401 | 403 {
  if (!userId) return 401;
  return canAccess ? 200 : 403;
}
