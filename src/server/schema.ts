import type { Db } from './db.js';
import { withTransaction } from './db.js';
import { seedDemoData } from './seed.js';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username     text NOT NULL UNIQUE,
    display_name text NOT NULL
  );

  -- Only a SHA-256 hash of the session token is stored.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    content    jsonb NOT NULL,
    version    integer NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents (owner_id);

  -- A row grants access. The primary key prevents duplicate shares.
  CREATE TABLE IF NOT EXISTS document_shares (
    document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (document_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS document_shares_user_idx ON document_shares (user_id);

  -- Added after the first release. Shares from before roles existed could edit, so
  -- they become editors. The application always sets the role of new shares itself.
  ALTER TABLE document_shares ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'editor'
    CHECK (role IN ('viewer', 'editor'));
`;

const INIT_LOCK = 728_041;

/** Creates or upgrades tables and adds demo data. Safe to run on every start. */
export async function initDatabase(pool: Db): Promise<void> {
  await withTransaction(pool, async (client) => {
    // Overlapping deploys may start together, and IF NOT EXISTS alone can race.
    await client.query('SELECT pg_advisory_xact_lock($1)', [INIT_LOCK]);
    await client.query(SCHEMA);
    await client.query('DELETE FROM sessions WHERE expires_at < now()');
    await seedDemoData(client);
  });
}
