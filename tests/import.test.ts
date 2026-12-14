import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ACTING_USER_HEADER, IMPORT_MAX_BYTES } from '../src/shared/limits';
import { type Agent, db, resetDatabase, signIn } from './helpers';

let alice: Agent;
beforeEach(async () => {
  await resetDatabase();
  ({ agent: alice } = await signIn('alice'));
});
afterAll(() => db.end());

const upload = (name: string, body: string | Buffer) =>
  alice
    .post('/api/documents/import')
    .set('Content-Type', 'text/plain')
    .set('X-File-Name', encodeURIComponent(name))
    .send(body);
const text = (value: string) => ({ type: 'text', text: value });

describe('importing .txt files', () => {
  it('keeps paragraphs, line breaks and indentation, and treats markup as text', async () => {
    const file = '﻿Title\r\n\r\nline one\r\n  line two\r\n\r\n\r\n<b>not bold</b> é 日本\r\n';
    const res = await upload('Meeting notes.TXT', file).expect(201);
    expect(res.body).toMatchObject({ title: 'Meeting notes', role: 'owner', version: 1 });
    expect(res.body.content.content).toEqual([
      { type: 'paragraph', content: [text('Title')] },
      { type: 'paragraph', content: [text('line one'), { type: 'hardBreak' }, text('  line two')] },
      { type: 'paragraph', content: [text('<b>not bold</b> é 日本')] },
    ]);
    // The imported content must pass the validation that later saves go through.
    const { id, content } = res.body;
    await alice.patch(`/api/documents/${id}`).send({ version: 1, content }).expect(200);
  });

  it('reads UTF-16 files from Windows Notepad', async () => {
    const res = await upload('n.txt', Buffer.from('﻿hello ü', 'utf16le')).expect(201);
    expect(res.body.content.content).toEqual([{ type: 'paragraph', content: [text('hello ü')] }]);
  });

  it.each([
    ['another file type', 'notes.docx', 'text', 415, 'UNSUPPORTED_FILE_TYPE'],
    ['a missing name', '', 'text', 415, 'UNSUPPORTED_FILE_TYPE'],
    ['an empty file', 'a.txt', '', 400, 'FILE_EMPTY'],
    ['only whitespace', 'a.txt', ' \n\t\r\n', 400, 'FILE_EMPTY'],
    ['binary data', 'a.txt', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0xff]), 400, 'FILE_NOT_TEXT'],
    ['NUL bytes', 'a.txt', 'a\0b', 400, 'FILE_NOT_TEXT'],
    ['an oversized file', 'a.txt', 'x'.repeat(IMPORT_MAX_BYTES + 1), 413, 'PAYLOAD_TOO_LARGE'],
    ['too many lines', 'a.txt', 'x\n'.repeat(90_000), 413, 'PAYLOAD_TOO_LARGE'],
  ])('rejects %s', async (_case, name, body, status, code) => {
    const res = await upload(name, body);
    expect([res.status, res.body.error?.code]).toEqual([status, code]);
    expect((await alice.get('/api/documents')).body.owned).toHaveLength(1);
  });

  it('accepts a file of exactly the maximum size and shortens long names', async () => {
    const res = await upload(`${'n'.repeat(250)}.txt`, 'x'.repeat(IMPORT_MAX_BYTES)).expect(201);
    expect(res.body.title).toHaveLength(200);
  });
});

describe('tabs signed in as different users', () => {
  it('refuses a request made for a user other than the signed-in one', async () => {
    const { user: bob } = await signIn('bob');
    const res = await alice.get('/api/documents').set(ACTING_USER_HEADER, bob.id).expect(409);
    expect(res.body.error.code).toBe('SESSION_CHANGED');
  });
});
