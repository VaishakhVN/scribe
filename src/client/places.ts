import type { DocumentList, DocumentSummary } from '../shared/types';

/** The pages of the workspace, shown when no document is open. */
export type Place = 'home' | 'mine' | 'shared';
export const PLACE_NAMES: Record<Place, string> = {
  home: 'Home',
  mine: 'My documents',
  shared: 'Shared with me',
};

/** What a place contains, most recently saved first. Home has everything the user can open. */
export function documentsIn(place: Place, { owned, shared }: DocumentList): DocumentSummary[] {
  const documents = place === 'home' ? [...owned, ...shared] : place === 'mine' ? owned : shared;
  return documents.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// Splits letters from their accents and drops the accents, so "resume" finds "Résumé".
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Keeps documents whose title contains every word of the query, in any order. */
export function searchByTitle(documents: DocumentSummary[], query: string): DocumentSummary[] {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  return documents.filter((d) => words.every((word) => simplify(d.title).includes(word)));
}
