import { Readable } from 'stream';
import { getAuth } from "@clerk/express";
import {
  FinalizeUploadBody,
  FinalizeUploadResponse,
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from '@workspace/api-zod';
import { Router, type IRouter, type Request, type Response } from 'express';

import { ObjectPermission } from '../lib/objectAcl';
import {
  ObjectMetadataValidationError,
  ObjectNotFoundError,
  ObjectStorageService,
} from '../lib/objectStorage';
import {
  getPrivateObjectAccessStatus,
  validateUploadMetadata,
} from '../lib/storagePolicy';
import { uploadUrlRateLimit } from '../lib/rateLimits';

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

/**
 * POST /storage/uploads/request-url
 *
 * Request a presigned URL for file upload.
 * The client sends JSON metadata (name, size, contentType) — NOT the file.
 * Then uploads the file directly to the returned presigned URL.
 * Requires auth middleware so public callers cannot mint write-capable URLs.
 */
router.post(
  '/storage/uploads/request-url',
  uploadUrlRateLimit,
  async (req: Request, res: Response) => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });

      return;
    }

    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid required fields' });
      return;
    }

    const validation = validateUploadMetadata(
      parsed.data.contentType,
      parsed.data.size,
    );
    if (!validation.valid) {
      res.status(validation.statusCode).json({ error: validation.error });
      return;
    }

    try {
      const { name, size, contentType } = parsed.data;

      // The owner-scoped path records who may finalize this upload. The App
      // Storage signed-URL endpoint does not expose signed metadata headers, so
      // the access policy is written after upload verification in /finalize.
      const uploadURL = await objectStorageService.getObjectEntityUploadURL(userId);
      const objectPath =
        objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json(
        RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
          metadata: { name, size, contentType },
        }),
      );
    } catch (error) {
      req.log.error({ err: error }, 'Error generating upload URL');
      res.status(500).json({ error: 'Failed to generate upload URL' });
    }
  },
);

router.post(
  '/storage/uploads/finalize',
  async (req: Request, res: Response): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const parsed = FinalizeUploadBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const expectedPrefix = `/objects/uploads/${userId}/`;
    if (
      !/^[A-Za-z0-9_-]+$/.test(userId) ||
      !parsed.data.objectPath.startsWith(expectedPrefix) ||
      !/^[0-9a-f-]{36}$/i.test(parsed.data.objectPath.slice(expectedPrefix.length))
    ) {
      res.status(403).json({ error: 'Object belongs to another user' });
      return;
    }

    try {
      const { contentType, size } = await objectStorageService.validateUploadedObject(
        parsed.data.objectPath,
      );
      await objectStorageService.trySetObjectEntityAclPolicy(
        parsed.data.objectPath,
        {
          owner: userId,
          visibility: parsed.data.visibility ?? 'authenticated',
        },
      );
      res.json(
        FinalizeUploadResponse.parse({
          objectPath: parsed.data.objectPath,
          contentType,
          size,
        }),
      );
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: 'Uploaded object not found' });
        return;
      }
      if (error instanceof ObjectMetadataValidationError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      req.log.error({ err: error }, 'Error finalizing uploaded object');
      res.status(500).json({ error: 'Failed to finalize upload' });
    }
  },
);

/**
 * GET /storage/public-objects/*
 *
 * Serve public assets from PUBLIC_OBJECT_SEARCH_PATHS.
 * These are unconditionally public — no authentication or ACL checks.
 * IMPORTANT: Always provide this endpoint when object storage is set up.
 */
router.get(
  '/storage/public-objects/*filePath',
  async (req: Request, res: Response) => {
    try {
      const raw = req.params.filePath;
      const filePath = Array.isArray(raw) ? raw.join('/') : raw;
      const file = await objectStorageService.searchPublicObject(filePath);
      if (!file) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      const response = await objectStorageService.downloadObject(file);

      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));

      if (response.body) {
        const nodeStream = Readable.fromWeb(
          response.body as ReadableStream<Uint8Array>,
        );
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch (error) {
      req.log.error({ err: error }, 'Error serving public object');
      res.status(500).json({ error: 'Failed to serve public object' });
    }
  },
);

/**
 * GET /storage/objects/*
 *
 * Serve object entities from PRIVATE_OBJECT_DIR.
 * These are served from a separate path from /public-objects and can optionally
 * be protected with authentication or ACL checks based on the use case.
 */
router.get('/storage/objects/*path', async (req: Request, res: Response) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: 'Sign in required' });
    return;
  }

  try {
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join('/') : raw;
    const objectPath = `/objects/${wildcardPath}`;
    const objectFile =
      await objectStorageService.getObjectEntityFile(objectPath);
    const canAccess = await objectStorageService.canAccessObjectEntity({
      userId,
      objectFile,
      requestedPermission: ObjectPermission.READ,
    });
    const accessStatus = getPrivateObjectAccessStatus(userId, canAccess);
    if (accessStatus !== 200) {
      res.status(accessStatus).json({ error: 'Forbidden' });
      return;
    }

    const response = await objectStorageService.downloadObject(
      objectFile,
      3600,
      true,
    );

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(
        response.body as ReadableStream<Uint8Array>,
      );
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      req.log.warn({ err: error }, 'Object not found');
      res.status(404).json({ error: 'Object not found' });
      return;
    }
    if (error instanceof ObjectMetadataValidationError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    req.log.error({ err: error }, 'Error serving object');
    res.status(500).json({ error: 'Failed to serve object' });
  }
});

export default router;
