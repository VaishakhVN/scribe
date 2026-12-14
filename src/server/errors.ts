import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { IMPORT_MAX_LABEL } from '../shared/limits.js';
import type { ApiErrorBody } from '../shared/types.js';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/** Also used when a document exists but is not visible, so its existence is not revealed. */
export const documentNotFound = () =>
  new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found, or you do not have access to it.');

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof z.ZodError) {
    const details = err.issues.slice(0, 10).map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    }));
    return new ApiError(400, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid request.', details);
  }

  // Errors raised by Express and express.json() carry a status and a type.
  const { type, status } = (err ?? {}) as { type?: string; status?: number };
  if (type === 'entity.too.large') {
    return new ApiError(
      413,
      'PAYLOAD_TOO_LARGE',
      `Too large. Documents can be up to 1 MB and imported files up to ${IMPORT_MAX_LABEL}.`,
    );
  }
  if (type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (status !== undefined && status >= 400 && status < 500) {
    return new ApiError(status, 'BAD_REQUEST', 'The request could not be processed.');
  }
  console.error(err);
  return new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const { status, code, message, details } = toApiError(err);
  const body: ApiErrorBody = {
    error: { code, message, ...(details !== undefined && { details }) },
  };
  res.status(status).json(body);
};
