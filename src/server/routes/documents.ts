import express, { Router } from 'express';
import { currentUser, requireUser } from '../auth.js';
import type { Db } from '../db.js';
import {
  createDocument,
  getDocument,
  listDocuments,
  listShares,
  revokeShare,
  shareDocument,
  updateDocument,
} from '../documents.js';
import { ApiError, documentNotFound } from '../errors.js';
import { importTextFile } from '../import.js';
import { IMPORT_MAX_BYTES } from '../../shared/limits.js';
import {
  EMPTY_DOC,
  createDocumentBody,
  isUuid,
  richTextContent,
  shareBody,
  title as titleSchema,
  updateDocumentBody,
} from '../validation.js';

function decodeFileName(header = ''): string {
  try {
    return decodeURIComponent(header);
  } catch {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid file name.');
  }
}

export function documentRoutes(db: Db): Router {
  const router = Router();
  router.use(requireUser(db));

  // Malformed ids would otherwise reach PostgreSQL and fail as a 500.
  router.param('id', (_req, _res, next, id: string) => {
    next(isUuid(id) ? undefined : documentNotFound());
  });
  router.param('userId', (_req, _res, next, userId: string) => {
    next(isUuid(userId) ? undefined : new ApiError(400, 'VALIDATION_ERROR', 'Invalid user id.'));
  });

  router.get('/', async (req, res) => {
    res.json(await listDocuments(db, currentUser(req).id));
  });

  router.post('/', async (req, res) => {
    const { title, content = EMPTY_DOC } = createDocumentBody.parse(req.body ?? {});
    res.status(201).json(await createDocument(db, currentUser(req).id, { title, content }));
  });

  // The request body is the file itself; its URI-encoded name is in a header.
  const readFile = express.raw({ type: 'text/plain', limit: IMPORT_MAX_BYTES });
  router.post('/import', readFile, async (req, res) => {
    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const file = importTextFile(decodeFileName(req.get('X-File-Name')), bytes);
    const input = {
      title: titleSchema.parse(file.title),
      content: richTextContent.parse(file.content),
    };
    res.status(201).json(await createDocument(db, currentUser(req).id, input));
  });

  router.get('/:id', async (req, res) => {
    res.json(await getDocument(db, currentUser(req).id, req.params.id));
  });

  router.patch('/:id', async (req, res) => {
    const input = updateDocumentBody.parse(req.body);
    res.json(await updateDocument(db, currentUser(req).id, req.params.id, input));
  });

  router.get('/:id/shares', async (req, res) => {
    res.json({ sharedWith: await listShares(db, currentUser(req).id, req.params.id) });
  });

  router.post('/:id/shares', async (req, res) => {
    const { username } = shareBody.parse(req.body);
    res.json({ sharedWith: await shareDocument(db, currentUser(req).id, req.params.id, username) });
  });

  router.delete('/:id/shares/:userId', async (req, res) => {
    const { id, userId } = req.params;
    res.json({ sharedWith: await revokeShare(db, currentUser(req).id, id, userId) });
  });

  return router;
}
