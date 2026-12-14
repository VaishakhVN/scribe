import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { DocumentDetail, RichTextNode, User } from '../src/shared/types';
import { type Agent, app, createDoc, db, doc, resetDatabase, signIn } from './helpers';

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

const shareWithBob = () =>
  alice.post(`${url}/shares`).send({ username: 'bob', role: 'editor' }).expect(200);
const titles = (documents: { title: string }[]) => documents.map((d) => d.title);

describe('creating and saving', () => {
  it('creates an empty document with defaults', async () => {
    const res = await charlie.post('/api/documents').expect(201);
    expect(res.body).toMatchObject({
      title: 'Untitled document',
      version: 1,
      role: 'owner',
      owner: { username: 'charlie' },
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
    });
  });

  it('round-trips every supported kind of formatting', async () => {
    const item = (text: string): RichTextNode => ({
      type: 'listItem',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    });
    const content: RichTextNode = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'all', marks: [{ type: 'bold' }, { type: 'italic' }] },
            { type: 'hardBreak' },
            { type: 'text', text: '<script>alert(1)</script>', marks: [{ type: 'underline' }] },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'outer' }] },
                { type: 'orderedList', attrs: { start: 3 }, content: [item('nested')] },
              ],
            },
          ],
        },
        { type: 'paragraph' },
      ],
    };
    const saved = await alice.patch(url).send({ version: 1, content }).expect(200);
    expect(saved.body.version).toBe(2);

    const reopened = await alice.get(url).expect(200);
    expect(reopened.body.content).toEqual(content);
    expect(reopened.body.title).toBe('Plan');
  });

  it('renames without touching the content', async () => {
    const res = await alice.patch(url).send({ version: 1, title: '  Roadmap ' }).expect(200);
    expect(res.body).toMatchObject({ title: 'Roadmap', version: 2, content: document.content });
  });
});

describe('access control', () => {
  it('requires a session on every document route', async () => {
    await request(app).get('/api/documents').expect(401);
    await request(app).post('/api/documents').expect(401);
    await request(app).get(url).expect(401);
    await request(app).patch(url).send({ version: 1, title: 'x' }).expect(401);
    await request(app).get(`${url}/shares`).expect(401);
    await request(app).post(`${url}/shares`).send({ username: 'bob' }).expect(401);
    await request(app).delete(`${url}/shares/${bobUser.id}`).expect(401);
  });

  it('hides the document from uninvited users on every route', async () => {
    const responses = await Promise.all([
      charlie.get(url),
      charlie.patch(url).send({ version: 1, content: doc('hacked') }),
      charlie.get(`${url}/shares`),
      charlie.post(`${url}/shares`).send({ username: 'charlie' }),
      charlie.delete(`${url}/shares/${bobUser.id}`),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('DOCUMENT_NOT_FOUND');
    }
    const list = await charlie.get('/api/documents').expect(200);
    expect(list.body).toEqual({ owned: [], shared: [] });
    expect((await alice.get(url)).body.content).toEqual(document.content);
  });

  it('lets an editor read and edit, listed separately from owned documents', async () => {
    await shareWithBob();
    const opened = await bob.get(url).expect(200);
    expect(opened.body).toMatchObject({ role: 'editor', owner: { username: 'alice' } });
    await bob.patch(url).send({ version: 1, content: doc('from bob') }).expect(200);
    expect((await alice.get(url)).body.content).toEqual(doc('from bob'));

    await createDoc(bob, 'Bob notes');
    const list = await bob.get('/api/documents').expect(200);
    expect(titles(list.body.owned)).toEqual(['Bob notes']);
    expect(titles(list.body.shared)).toEqual(['Plan', 'Welcome to Scribe']);
  });

  it('does not let an editor rename or manage sharing', async () => {
    await shareWithBob();
    const responses = await Promise.all([
      bob.patch(url).send({ version: 1, title: 'Mine now', content: doc('x') }),
      bob.get(`${url}/shares`),
      bob.post(`${url}/shares`).send({ username: 'charlie' }),
      bob.delete(`${url}/shares/${bobUser.id}`),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('OWNER_ONLY');
    }
    expect((await alice.get(url)).body).toMatchObject({ title: 'Plan', version: 1 });
    await charlie.get(url).expect(404);
  });

  it('removes access immediately on revocation', async () => {
    await shareWithBob();
    await bob.get(url).expect(200);
    const res = await alice.delete(`${url}/shares/${bobUser.id}`).expect(200);
    expect(res.body.sharedWith).toEqual([]);
    await bob.get(url).expect(404);
    await bob.patch(url).send({ version: 1, content: doc('late save') }).expect(404);
  });
});

describe('sharing', () => {
  it('is idempotent and returns the current list', async () => {
    await shareWithBob();
    const again = await alice.post(`${url}/shares`).send({ username: ' BOB ' }).expect(200);
    const expected = [{ ...bobUser, role: 'editor' }];
    expect(again.body.sharedWith).toEqual(expected);
    expect((await alice.get(`${url}/shares`)).body.sharedWith).toEqual(expected);
  });

  it('rejects unknown users and sharing with yourself', async () => {
    const unknown = await alice.post(`${url}/shares`).send({ username: 'mallory' }).expect(404);
    expect(unknown.body.error.code).toBe('USER_NOT_FOUND');
    const self = await alice.post(`${url}/shares`).send({ username: 'alice' }).expect(400);
    expect(self.body.error.code).toBe('CANNOT_SHARE_WITH_SELF');
  });
});

describe('version checking', () => {
  it('rejects a stale save and keeps the newer content', async () => {
    await shareWithBob();
    await bob.patch(url).send({ version: 1, content: doc('bob wins') }).expect(200);
    const stale = await alice.patch(url).send({ version: 1, content: doc('stale') }).expect(409);
    expect(stale.body.error).toMatchObject({
      code: 'VERSION_CONFLICT',
      details: { currentVersion: 2 },
    });
    expect((await alice.get(url)).body.content).toEqual(doc('bob wins'));
  });

  it('accepts exactly one of several simultaneous saves', async () => {
    const statuses = await Promise.all(
      [1, 2, 3, 4, 5].map(
        async (n) => (await alice.patch(url).send({ version: 1, content: doc(`${n}`) })).status,
      ),
    );
    expect(statuses.sort()).toEqual([200, 409, 409, 409, 409]);
    expect((await alice.get(url)).body.version).toBe(2);
  });
});

describe('validation', () => {
  const nested = (depth: number) => {
    let json = '{"type":"paragraph"}';
    for (let i = 0; i < depth; i++) {
      json = `{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"},${json}]}]}`;
    }
    return `{"version":1,"content":{"type":"doc","content":[${json}]}}`;
  };

  it.each([
    ['an empty title', { version: 1, title: '   ' }],
    ['a title over 200 characters', { version: 1, title: 'x'.repeat(201) }],
    ['a missing version', { title: 'x' }],
    ['no changes', { version: 1 }],
    ['content that is not a document', { version: 1, content: 'hello' }],
    ['null content', { version: 1, content: null }],
    ['an unknown node', { version: 1, content: { type: 'doc', content: [{ type: 'iframe' }] } }],
    [
      'an unknown mark',
      {
        version: 1,
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'x',
                  marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
                },
              ],
            },
          ],
        },
      },
    ],
    ['a NUL character', { version: 1, content: doc('a\0b') }],
    ['an unpaired surrogate', { version: 1, content: doc('a\ud800b') }],
  ])('rejects %s', async (_name, body) => {
    const res = await alice.patch(url).send(body).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect((await alice.get(url)).body.version).toBe(1);
  });

  it('rejects hostile nesting without crashing', async () => {
    const send = (depth: number) =>
      alice.patch(url).set('Content-Type', 'application/json').send(nested(depth));
    expect((await send(10_000)).status).toBe(400);
    expect((await send(10)).status).toBe(200);
  });

  it('drops attributes that are not on the allowlist', async () => {
    const content = {
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { onclick: 'alert(1)' } }],
    };
    const res = await alice.patch(url).send({ version: 1, content }).expect(200);
    expect(res.body.content).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
  });

  it('returns clear errors for malformed requests', async () => {
    await alice.get('/api/documents/not-a-uuid').expect(404);
    await alice.delete(`${url}/shares/not-a-uuid`).expect(400);
    const badJson = await alice
      .patch(url)
      .set('Content-Type', 'application/json')
      .send('{"version":')
      .expect(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');
    const tooLarge = await alice.patch(url).send({ version: 1, content: doc('x'.repeat(1_100_000)) });
    expect(tooLarge.status).toBe(413);
    const unknownRoute = await alice.get('/api/nope').expect(404);
    expect(unknownRoute.body.error.code).toBe('NOT_FOUND');
  });
});
