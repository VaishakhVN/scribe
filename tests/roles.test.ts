import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { DocumentDetail, ShareRole, User } from '../src/shared/types';
import { type Agent, createDoc, db, doc, resetDatabase, signIn } from './helpers';

let alice: Agent;
let bob: Agent;
let charlie: Agent;
let bobUser: User;
let document: DocumentDetail;
let url: string;

beforeEach(async () => {
  await resetDatabase();
  ({ agent: alice } = await signIn('alice'));
  ({ agent: bob, user: bobUser } = await signIn('bob'));
  ({ agent: charlie } = await signIn('charlie'));
  document = await createDoc(alice);
  url = `/api/documents/${document.id}`;
});
afterAll(() => db.end());

const share = (role?: ShareRole) =>
  alice.post(`${url}/shares`).send({ username: 'bob', role }).expect(200);
const saveAsBob = (version = 1) => bob.patch(url).send({ version, content: doc('from bob') });
const currentDocument = async () => (await alice.get(url).expect(200)).body as DocumentDetail;

describe('viewers', () => {
  beforeEach(() => share('viewer'));

  it('can open the document and see it listed as shared', async () => {
    const opened = await bob.get(url).expect(200);
    expect(opened.body).toMatchObject({ role: 'viewer', content: document.content });
    const list = await bob.get('/api/documents').expect(200);
    expect(list.body.owned).toEqual([]);
    expect(list.body.shared[0]).toMatchObject({ title: 'Plan', role: 'viewer' });
  });

  it('cannot change anything, whatever the request contains', async () => {
    const responses = await Promise.all([
      saveAsBob(),
      saveAsBob(99), // a stale version must not hide the real reason
      bob.patch(url).send({ version: 1, title: 'Mine now' }),
      bob.patch(url).send({ version: 1, title: 'Mine now', content: doc('x') }),
      bob.patch(url).send({ version: 1, content: doc('x'), role: 'editor' }),
    ]);
    // Unknown fields are ignored, so claiming a role changes nothing.
    expect(responses.map((r) => [r.status, r.body.error.code])).toEqual(
      responses.map(() => [403, 'READ_ONLY']),
    );
    expect(await currentDocument()).toEqual(document);
  });

  it('cannot see or change who has access, including their own role', async () => {
    const responses = await Promise.all([
      bob.get(`${url}/shares`),
      bob.post(`${url}/shares`).send({ username: 'bob', role: 'editor' }),
      bob.post(`${url}/shares`).send({ username: 'charlie', role: 'viewer' }),
      bob.delete(`${url}/shares/${bobUser.id}`),
    ]);
    expect(responses.map((r) => [r.status, r.body.error.code])).toEqual(
      responses.map(() => [403, 'OWNER_ONLY']),
    );
    expect((await bob.get(url)).body.role).toBe('viewer');
    await charlie.get(url).expect(404);
  });
});

describe('choosing a role', () => {
  it('gives view-only access unless a role is chosen', async () => {
    const res = await share();
    expect(res.body.sharedWith).toEqual([{ ...bobUser, role: 'viewer' }]);
    await saveAsBob().expect(403);
  });

  it('applies upgrades and downgrades to the next request', async () => {
    await share('viewer');
    expect((await share('editor')).body.sharedWith).toEqual([{ ...bobUser, role: 'editor' }]);
    await saveAsBob(1).expect(200);
    await share('viewer');
    await saveAsBob(2).expect(403);
    expect((await currentDocument()).version).toBe(2);
  });

  it('keeps an existing role when the request does not name one', async () => {
    await share('editor');
    expect((await share()).body.sharedWith).toEqual([{ ...bobUser, role: 'editor' }]);
  });

  it('rejects roles that cannot be granted', async () => {
    for (const role of ['owner', 'admin', '', 'Editor', null, 1]) {
      const res = await alice.post(`${url}/shares`).send({ username: 'bob', role }).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    await bob.get(url).expect(404);
  });
});

describe('permission changes during a save', () => {
  /** Resolves once a query in this database is waiting for a lock. */
  async function untilSomeoneWaits() {
    await expect
      .poll(async () => {
        const { rows } = await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
           WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        return rows[0]!.n;
      })
      .toBeGreaterThan(0);
  }

  // Each case holds a permission change open, starts a save that has already passed
  // its first permission check, then commits the change underneath that save.
  it.each([
    ['downgrade', `UPDATE document_shares SET role = 'viewer'`, 403, 'READ_ONLY'],
    ['revocation', 'DELETE FROM document_shares', 404, 'DOCUMENT_NOT_FOUND'],
  ])('refuses a save overtaken by a %s', async (_name, change, status, code) => {
    await share('editor');
    const owner = await db.connect();
    try {
      await owner.query('BEGIN');
      await owner.query('SELECT 1 FROM documents WHERE id = $1 FOR UPDATE', [document.id]);
      await owner.query(`${change} WHERE document_id = $1`, [document.id]);
      const save = saveAsBob().then((res) => res);
      await untilSomeoneWaits();
      await owner.query('COMMIT');
      const res = await save;
      expect([res.status, res.body.error?.code]).toEqual([status, code]);
    } finally {
      owner.release(true);
    }
    expect(await currentDocument()).toEqual(document);
  });

  // The other half of the guarantee: the real sharing routes take the same lock.
  it.each([
    ['changing a role', () => share('viewer').then((res) => res)],
    ['revoking', () => alice.delete(`${url}/shares/${bobUser.id}`).then((res) => res)],
  ])('makes %s wait for a save in progress', async (_name, changeAccess) => {
    await share('editor');
    const save = await db.connect();
    try {
      await save.query('BEGIN');
      await save.query('SELECT 1 FROM documents WHERE id = $1 FOR UPDATE', [document.id]);
      let done = false;
      const change = changeAccess().then((res) => {
        done = true;
        return res;
      });
      await untilSomeoneWaits();
      expect(done).toBe(false);
      await save.query('COMMIT');
      expect((await change).status).toBe(200);
    } finally {
      save.release(true);
    }
    expect((await saveAsBob()).status).toBeGreaterThanOrEqual(403);
  });

  it('stays consistent when saves and role changes collide repeatedly', async () => {
    let version = 1;
    for (let round = 0; round < 15; round++) {
      await share('editor');
      const [save] = await Promise.all([saveAsBob(version), share('viewer')]);
      expect([200, 403]).toContain(save.status);
      if (save.status === 200) version++;
      await saveAsBob(version).expect(403);
      expect((await currentDocument()).version).toBe(version);
    }
  });
});
