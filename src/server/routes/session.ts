import { Router } from 'express';
import type { User } from '../../shared/types.js';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  cookieOptions,
  createSession,
  currentUser,
  deleteSession,
  requireUser,
} from '../auth.js';
import type { Db } from '../db.js';
import { ApiError } from '../errors.js';
import { loginBody } from '../validation.js';

const USER_COLUMNS = 'id, username, display_name AS "displayName"';

export function sessionRoutes(db: Db, secureCookies: boolean): Router {
  const router = Router();

  router.get('/demo-users', async (_req, res) => {
    const { rows } = await db.query<User>(`SELECT ${USER_COLUMNS} FROM users ORDER BY username`);
    res.json({ users: rows });
  });

  router.get('/session', requireUser(db), (req, res) => {
    res.json({ user: currentUser(req) });
  });

  // Signs in, or switches user when already signed in.
  router.post('/session', async (req, res) => {
    const { username } = loginBody.parse(req.body);
    const { rows } = await db.query<User>(
      `SELECT ${USER_COLUMNS} FROM users WHERE username = $1`,
      [username],
    );
    const user = rows[0];
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'That demo user does not exist.');

    await deleteSession(db, req.cookies[SESSION_COOKIE]);
    const token = await createSession(db, user.id);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(secureCookies), maxAge: SESSION_TTL_MS });
    res.json({ user });
  });

  router.delete('/session', async (req, res) => {
    await deleteSession(db, req.cookies[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, cookieOptions(secureCookies));
    res.status(204).end();
  });

  return router;
}
