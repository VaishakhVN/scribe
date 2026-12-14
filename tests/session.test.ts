import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app';
import { createPool } from '../src/server/db';
import { initDatabase } from '../src/server/schema';
import { app, db, resetDatabase, signIn } from './helpers';

const WELCOME = '00000000-0000-4000-8000-000000000101';

beforeEach(resetDatabase);
afterAll(() => db.end());

describe('health', () => {
  it('reports the database as up', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 when the database is unreachable, while liveness stays ok', async () => {
    const deadDb = createPool('postgres://x:x@127.0.0.1:1/none_test');
    const deadApp = createApp({ db: deadDb });
    await request(deadApp).get('/api/health').expect(503);
    await request(deadApp).get('/api/health/live').expect(200);
    await deadDb.end();
  });
});

describe('demo sessions', () => {
  it('lists the three seeded users', async () => {
    const res = await request(app).get('/api/demo-users').expect(200);
    expect(res.body.users.map((u: { username: string }) => u.username)).toEqual([
      'alice',
      'bob',
      'charlie',
    ]);
  });

  it('sets an HttpOnly cookie and stores only a hash of the token', async () => {
    const res = await request(app).post('/api/session').send({ username: 'alice' }).expect(200);
    const cookie = res.get('Set-Cookie')![0]!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);

    const token = /draftspace_session=([^;]+)/.exec(cookie)![1]!;
    const { rows } = await db.query('SELECT token_hash FROM sessions');
    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).not.toBe(token);
  });

  it('marks the cookie Secure when configured for production', async () => {
    const res = await request(createApp({ db, secureCookies: true }))
      .post('/api/session')
      .send({ username: 'alice' });
    expect(res.get('Set-Cookie')![0]).toMatch(/Secure/);
  });

  it('rejects unknown users, missing sessions and forged cookies', async () => {
    await request(app).post('/api/session').send({ username: 'mallory' }).expect(404);
    await request(app).post('/api/session').send({}).expect(400);
    await request(app).get('/api/documents').expect(401);
    await request(app).get('/api/documents').set('Cookie', 'draftspace_session=alice').expect(401);
  });

  it('rejects an expired session', async () => {
    const { agent } = await signIn('alice');
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 second'");
    await agent.get('/api/session').expect(401);
  });

  it('invalidates the old token when switching user and when signing out', async () => {
    const first = await request(app).post('/api/session').send({ username: 'alice' });
    const aliceCookie = first.get('Set-Cookie')![0]!.split(';')[0]!;
    const second = await request(app)
      .post('/api/session')
      .set('Cookie', aliceCookie)
      .send({ username: 'bob' });
    const bobCookie = second.get('Set-Cookie')![0]!.split(';')[0]!;

    await request(app).get('/api/session').set('Cookie', aliceCookie).expect(401);
    const me = await request(app).get('/api/session').set('Cookie', bobCookie).expect(200);
    expect(me.body.user.username).toBe('bob');

    await request(app).delete('/api/session').set('Cookie', bobCookie).expect(204);
    await request(app).get('/api/session').set('Cookie', bobCookie).expect(401);
  });
});

describe('database initialization', () => {
  it('keeps edits and does not restore revoked access when run again', async () => {
    const { agent: alice } = await signIn('alice');
    const { agent: bob, user: bobUser } = await signIn('bob');
    await bob.get(`/api/documents/${WELCOME}`).expect(200);
    await alice.patch(`/api/documents/${WELCOME}`).send({ version: 1, title: 'Edited' }).expect(200);
    await alice.delete(`/api/documents/${WELCOME}/shares/${bobUser.id}`).expect(200);

    // Two at once, as when an old and a new deployment overlap.
    await Promise.all([initDatabase(db), initDatabase(db)]);

    const after = await alice.get(`/api/documents/${WELCOME}`).expect(200);
    expect(after.body.title).toBe('Edited');
    await bob.get(`/api/documents/${WELCOME}`).expect(404);
  });

  it('upgrades a database from before roles, keeping documents and shares', async () => {
    const { agent: alice } = await signIn('alice');
    const { agent: bob, user: bobUser } = await signIn('bob');
    const { body: plan } = await alice.post('/api/documents').send({ title: 'Plan' }).expect(201);
    // Exactly the first release's table: no role column, and shares that could edit.
    await db.query('ALTER TABLE document_shares DROP COLUMN role');
    await db.query('INSERT INTO document_shares (document_id, user_id) VALUES ($1, $2)', [
      plan.id,
      bobUser.id,
    ]);
    const snapshot = async () => ({
      documents: (await db.query('SELECT * FROM documents ORDER BY id')).rows,
      shares: (
        await db.query(
          'SELECT document_id, user_id, created_at FROM document_shares ORDER BY document_id',
        )
      ).rows,
    });
    const before = await snapshot();
    expect(before.shares).toHaveLength(2);

    await Promise.all([initDatabase(db), initDatabase(db)]);

    expect(await snapshot()).toEqual(before);
    const roles = await db.query('SELECT DISTINCT role FROM document_shares');
    expect(roles.rows).toEqual([{ role: 'editor' }]);
    const content = { type: 'doc', content: [{ type: 'paragraph' }] };
    await bob.patch(`/api/documents/${plan.id}`).send({ version: 1, content }).expect(200);

    // Running it again must not turn viewers back into editors.
    await alice
      .post(`/api/documents/${plan.id}/shares`)
      .send({ username: 'bob', role: 'viewer' })
      .expect(200);
    await initDatabase(db);
    await bob.patch(`/api/documents/${plan.id}`).send({ version: 2, content }).expect(403);
  });
});
