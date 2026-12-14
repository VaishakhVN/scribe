import { existsSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../src/server/app';
import { createPool } from '../src/server/db';
import { initDatabase } from '../src/server/schema';
import type { DocumentDetail, RichTextNode, User } from '../src/shared/types';

if (existsSync('.env')) process.loadEnvFile('.env');

function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set. Copy .env.example to .env.');
  // The suite deletes every row, so refuse anything that is not clearly a test database.
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must name a database ending in "_test".');
  }
  return url;
}

export const db = createPool(testDatabaseUrl());
export const app = createApp({ db });

/** Empties every table, then runs the real schema and seed code. */
export async function resetDatabase() {
  await initDatabase(db);
  await db.query('TRUNCATE users, sessions, documents, document_shares');
  await initDatabase(db);
}

export type Agent = ReturnType<typeof request.agent>;

/** Signs in through the API and returns an agent that keeps the session cookie. */
export async function signIn(username: string): Promise<{ agent: Agent; user: User }> {
  const agent = request.agent(app);
  const res = await agent.post('/api/session').send({ username }).expect(200);
  return { agent, user: res.body.user };
}

export const doc = (text: string): RichTextNode => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

export async function createDoc(agent: Agent, title = 'Plan'): Promise<DocumentDetail> {
  const res = await agent
    .post('/api/documents')
    .send({ title, content: doc('first draft') })
    .expect(201);
  return res.body;
}
