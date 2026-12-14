import type { PoolClient } from 'pg';
import type { RichTextNode } from '../shared/types.js';

const ALICE = '00000000-0000-4000-8000-000000000001';
const BOB = '00000000-0000-4000-8000-000000000002';
const CHARLIE = '00000000-0000-4000-8000-000000000003';
const WELCOME_DOC = '00000000-0000-4000-8000-000000000101';

const USERS = [
  [ALICE, 'alice', 'Alice'],
  [BOB, 'bob', 'Bob'],
  [CHARLIE, 'charlie', 'Charlie'],
] as const;

const text = (value: string): RichTextNode => ({ type: 'text', text: value });
const bold = (value: string): RichTextNode => ({ ...text(value), marks: [{ type: 'bold' }] });
const paragraph = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content });
const item = (value: string): RichTextNode => ({
  type: 'listItem',
  content: [paragraph(text(value))],
});

const WELCOME_CONTENT: RichTextNode = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [text('Welcome to Scribe')] },
    paragraph(text('Alice owns this document and has shared it with '), bold('Bob'), text('.')),
    {
      type: 'bulletList',
      content: [
        item('Bob can view and edit the content.'),
        item('Only Alice can rename it or manage sharing.'),
        item('Charlie cannot open it without an invitation.'),
      ],
    },
  ],
};

export async function seedDemoData(client: PoolClient): Promise<void> {
  for (const user of USERS) {
    await client.query(
      `INSERT INTO users (id, username, display_name) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [...user],
    );
  }

  const inserted = await client.query(
    `INSERT INTO documents (id, owner_id, title, content) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO NOTHING`,
    [WELCOME_DOC, ALICE, 'Welcome to Scribe', JSON.stringify(WELCOME_CONTENT)],
  );
  // Share only on first creation, so a restart never restores revoked access.
  if (inserted.rowCount === 1) {
    await client.query(
      `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, 'editor')`,
      [WELCOME_DOC, BOB],
    );
  }
}
