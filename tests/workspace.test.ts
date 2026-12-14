import { getSchema } from '@tiptap/core';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { formatDate } from '../src/client/documentDisplay';
import { schemaExtensions } from '../src/client/editorExtensions';
import { documentsIn, searchByTitle } from '../src/client/places';
import { TEMPLATES } from '../src/client/templates';
import type { DocumentSummary } from '../src/shared/types';
import { db, resetDatabase, signIn } from './helpers';

beforeEach(resetDatabase);
afterAll(() => db.end());

describe('templates', () => {
  it.each(TEMPLATES)('$name is saved unchanged and opens in the editor', async ({ document }) => {
    const { agent: alice } = await signIn('alice');
    const created = await alice.post('/api/documents').send(document).expect(201);
    const { body } = await alice.get(`/api/documents/${created.body.id}`).expect(200);
    expect(body).toMatchObject({ role: 'owner', version: 1, ...document });
    getSchema(schemaExtensions).nodeFromJSON(body.content).check();
  });
});

const summary = (title: string, updatedAt = ''): DocumentSummary =>
  ({ title, updatedAt }) as DocumentSummary;
const titles = (documents: DocumentSummary[]) => documents.map((d) => d.title);

describe('workspace lists', () => {
  it('orders each place by last save', () => {
    const list = {
      owned: [summary('old', '2026-01-01'), summary('new', '2026-03-01')],
      shared: [summary('middle', '2026-02-01')],
    };
    expect(titles(documentsIn('home', list))).toEqual(['new', 'middle', 'old']);
    expect(titles(documentsIn('mine', list))).toEqual(['new', 'old']);
    expect(titles(documentsIn('shared', list))).toEqual(['middle']);
  });

  it('finds titles by every word, in any order, ignoring case and accents', () => {
    const all = ['Résumé review', 'Launch plan', 'Plan B (50%)'].map((t) => summary(t));
    expect(titles(searchByTitle(all, 'REVIEW resume'))).toEqual(['Résumé review']);
    expect(titles(searchByTitle(all, '  plan '))).toEqual(['Launch plan', 'Plan B (50%)']);
    expect(titles(searchByTitle(all, '(50%)'))).toEqual(['Plan B (50%)']);
    expect(titles(searchByTitle(all, 'plan review'))).toEqual([]);
    expect(searchByTitle(all, '   ')).toHaveLength(3);
  });

  it('names recent days, including across a month and a year', () => {
    const now = new Date(2026, 0, 1, 9, 0);
    const at = (...args: [number, number, number, number]) => new Date(...args).toISOString();
    expect(formatDate(at(2026, 0, 1, 0), now)).toMatch(/^Today, /);
    expect(formatDate(at(2025, 11, 31, 23), now)).toMatch(/^Yesterday, /);
    expect(formatDate(at(2025, 11, 30, 23), now)).toContain('2025');
    expect(formatDate(at(2026, 0, 1, 9), new Date(2026, 4, 5))).not.toMatch(/day|2026/);
  });
});
