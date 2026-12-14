/**
 * DEMO AUTHENTICATION. Anyone can sign in as any seeded user without a
 * password, so reviewers can switch between accounts. It is not suitable for
 * production. Everything after sign-in (random tokens, hashed storage, expiry,
 * HttpOnly cookies, per-request checks) works like a normal session.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, RequestHandler } from 'express';
import { ACTING_USER_HEADER } from '../shared/limits.js';
import type { User } from '../shared/types.js';
import type { Db } from './db.js';
import { ApiError } from './errors.js';

export const SESSION_COOKIE = 'draftspace_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const cookieOptions = (secure: boolean): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure,
  path: '/',
});

export async function createSession(db: Db, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
    hashToken(token),
    userId,
    new Date(Date.now() + SESSION_TTL_MS),
  ]);
  return token;
}

export async function deleteSession(db: Db, token: unknown): Promise<void> {
  if (typeof token !== 'string') return;
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export function requireUser(db: Db): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies[SESSION_COOKIE];
    if (typeof token === 'string') {
      const { rows } = await db.query<User>(
        `SELECT u.id, u.username, u.display_name AS "displayName"
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > now()`,
        [hashToken(token)],
      );
      req.user = rows[0];
    }
    if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Please choose a demo user first.');

    // All tabs share one cookie. Without this check, switching user in one tab
    // would make another tab save as the wrong person. It grants no access.
    const expected = req.get(ACTING_USER_HEADER);
    if (expected !== undefined && expected !== req.user.id) {
      throw new ApiError(
        409,
        'SESSION_CHANGED',
        `This browser is now signed in as ${req.user.displayName}, probably from another tab.`,
      );
    }
    next();
  };
}

export function currentUser(req: Pick<Request, 'user'>): User {
  if (!req.user) throw new Error('currentUser() was called on a route without requireUser()');
  return req.user;
}
