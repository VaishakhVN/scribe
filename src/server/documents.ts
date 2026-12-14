/** All document and sharing queries. Every function is scoped to the acting user. */
import type { PoolClient } from 'pg';
import type {
  Collaborator,
  DocumentDetail,
  DocumentList,
  DocumentRole,
  DocumentSummary,
  RichTextNode,
  ShareRole,
} from '../shared/types.js';
import { type Db, withTransaction } from './db.js';
import { ApiError, documentNotFound } from './errors.js';

interface SummaryRow {
  id: string;
  title: string;
  version: number;
  created_at: Date;
  updated_at: Date;
  role: DocumentRole;
  owner_id: string;
  owner_username: string;
  owner_display_name: string;
}
interface DetailRow extends SummaryRow {
  content: RichTextNode;
}

// The acting user ($1) as 'owner', 'editor', 'viewer', or NULL without access.
const ROLE = `(
  CASE WHEN d.owner_id = $1 THEN 'owner'
  ELSE (SELECT s.role FROM document_shares s WHERE s.document_id = d.id AND s.user_id = $1) END
)`;
const CAN_READ = `${ROLE} IS NOT NULL`;
const CAN_EDIT = `${ROLE} IN ('owner', 'editor')`;
const SUMMARY_COLUMNS = `
  d.id, d.title, d.version, d.created_at, d.updated_at, ${ROLE} AS role,
  o.id AS owner_id, o.username AS owner_username, o.display_name AS owner_display_name`;

const toSummary = (row: SummaryRow): DocumentSummary => ({
  id: row.id,
  title: row.title,
  role: row.role,
  owner: {
    id: row.owner_id,
    username: row.owner_username,
    displayName: row.owner_display_name,
  },
  version: row.version,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});
const toDetail = (row: DetailRow): DocumentDetail => ({ ...toSummary(row), content: row.content });

export async function listDocuments(db: Db, userId: string): Promise<DocumentList> {
  const { rows } = await db.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
     FROM documents d JOIN users o ON o.id = d.owner_id
     WHERE ${CAN_READ}
     ORDER BY d.updated_at DESC, d.id`,
    [userId],
  );
  const all = rows.map(toSummary);
  return {
    owned: all.filter((d) => d.role === 'owner'),
    shared: all.filter((d) => d.role !== 'owner'),
  };
}

export async function getDocument(db: Db, userId: string, id: string): Promise<DocumentDetail> {
  const { rows } = await db.query<DetailRow>(
    `SELECT ${SUMMARY_COLUMNS}, d.content
     FROM documents d JOIN users o ON o.id = d.owner_id
     WHERE d.id = $2 AND ${CAN_READ}`,
    [userId, id],
  );
  if (!rows[0]) throw documentNotFound();
  return toDetail(rows[0]);
}

export async function createDocument(
  db: Db,
  userId: string,
  input: { title: string; content: RichTextNode },
): Promise<DocumentDetail> {
  const { rows } = await db.query<{ id: string }>(
    'INSERT INTO documents (owner_id, title, content) VALUES ($1, $2, $3) RETURNING id',
    [userId, input.title, JSON.stringify(input.content)],
  );
  return getDocument(db, userId, rows[0]!.id);
}

/**
 * Makes saves and sharing changes to one document take turns. Statements that follow
 * in the transaction see everything committed before the lock was granted, so a save
 * can never act on a permission that has already been taken away.
 */
async function lockDocument(client: PoolClient, id: string): Promise<void> {
  await client.query('SELECT 1 FROM documents WHERE id = $1 FOR UPDATE', [id]);
}

const readOnly = () =>
  new ApiError(403, 'READ_ONLY', 'You have view-only access, so you cannot change this document.');

export async function updateDocument(
  db: Db,
  userId: string,
  id: string,
  input: { version: number; title?: string; content?: RichTextNode },
): Promise<DocumentDetail> {
  const existing = await getDocument(db, userId, id);
  if (existing.role === 'viewer') throw readOnly();
  if (input.title !== undefined && existing.role !== 'owner') {
    throw new ApiError(403, 'OWNER_ONLY', 'Only the owner can rename this document.');
  }

  // The checks above only produce clear errors. This UPDATE is what enforces the
  // version and the permission, both re-read after the lock.
  const saved = await withTransaction(db, async (client) => {
    await lockDocument(client, id);
    const { rows } = await client.query<DetailRow>(
      `UPDATE documents d
       SET title = COALESCE($4, d.title),
           content = COALESCE($5::jsonb, d.content),
           version = d.version + 1,
           updated_at = now()
       FROM users o
       WHERE d.id = $2 AND d.version = $3 AND o.id = d.owner_id AND ${CAN_EDIT}
       RETURNING ${SUMMARY_COLUMNS}, d.content`,
      [
        userId,
        id,
        input.version,
        input.title ?? null,
        input.content === undefined ? null : JSON.stringify(input.content),
      ],
    );
    return rows[0];
  });
  if (saved) return toDetail(saved);

  const latest = await getDocument(db, userId, id); // 404 if access was just revoked
  if (latest.role === 'viewer') throw readOnly();
  throw new ApiError(
    409,
    'VERSION_CONFLICT',
    'This document was changed since you opened it. Reload to get the latest version.',
    { currentVersion: latest.version },
  );
}

async function requireOwner(db: Db, userId: string, id: string): Promise<void> {
  const document = await getDocument(db, userId, id);
  if (document.role !== 'owner') {
    throw new ApiError(403, 'OWNER_ONLY', 'Only the owner can manage sharing.');
  }
}

export async function listShares(db: Db, userId: string, id: string): Promise<Collaborator[]> {
  await requireOwner(db, userId, id);
  const { rows } = await db.query<Collaborator>(
    `SELECT u.id, u.username, u.display_name AS "displayName", s.role
     FROM document_shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1
     ORDER BY u.username`,
    [id],
  );
  return rows;
}

/**
 * Gives access or changes an existing role, and can be repeated safely. Without a
 * role, new access is view-only and existing access stays as it is.
 */
export async function shareDocument(
  db: Db,
  userId: string,
  id: string,
  { username, role }: { username: string; role?: ShareRole },
): Promise<Collaborator[]> {
  await requireOwner(db, userId, id);
  const { rows } = await db.query<{ id: string }>('SELECT id FROM users WHERE username = $1', [
    username,
  ]);
  const target = rows[0];
  if (!target) throw new ApiError(404, 'USER_NOT_FOUND', `No user named "${username}" exists.`);
  if (target.id === userId) {
    throw new ApiError(400, 'CANNOT_SHARE_WITH_SELF', 'You already own this document.');
  }
  await withTransaction(db, async (client) => {
    await lockDocument(client, id);
    await client.query(
      `INSERT INTO document_shares (document_id, user_id, role)
       VALUES ($1, $2, COALESCE($3, 'viewer'))
       ON CONFLICT (document_id, user_id)
       DO UPDATE SET role = COALESCE($3, document_shares.role)`,
      [id, target.id, role ?? null],
    );
  });
  return listShares(db, userId, id);
}

/** Idempotent: the result is the same whether or not the share existed. */
export async function revokeShare(
  db: Db,
  userId: string,
  id: string,
  sharedUserId: string,
): Promise<Collaborator[]> {
  await requireOwner(db, userId, id);
  await withTransaction(db, async (client) => {
    await lockDocument(client, id);
    await client.query('DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2', [
      id,
      sharedUserId,
    ]);
  });
  return listShares(db, userId, id);
}
