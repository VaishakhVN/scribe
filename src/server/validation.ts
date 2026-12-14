import { z } from 'zod';
import { TITLE_MAX_LENGTH } from '../shared/limits.js';
import { type RichTextNode, SHARE_ROLES } from '../shared/types.js';

const MAX_NESTING = 50;

// PostgreSQL text and jsonb cannot store NUL characters or unpaired surrogates.
const storableText = z
  .string()
  .refine((v) => !v.includes('\0') && v.isWellFormed(), 'Text contains unsupported characters.');

/*
 * Allowlist of rich-text nodes. It must match the extensions enabled in the
 * editor. Unknown node types are rejected; unknown attributes are dropped.
 */
const marks = z.array(z.object({ type: z.enum(['bold', 'italic', 'underline']) })).optional();
const textNode = z.object({
  type: z.literal('text'),
  text: storableText.min(1),
  marks,
});
const hardBreak = z.object({ type: z.literal('hardBreak'), marks });
const inline = z.array(z.discriminatedUnion('type', [textNode, hardBreak])).optional();

const paragraph = z.object({ type: z.literal('paragraph'), content: inline });
const heading = z.object({
  type: z.literal('heading'),
  attrs: z.object({ level: z.int().min(1).max(3) }),
  content: inline,
});
// As in the editor schema, a list item starts with a paragraph.
const listItems: z.ZodType<RichTextNode[]> = z.lazy(() =>
  z.array(z.object({ type: z.literal('listItem'), content: z.tuple([paragraph], block) })).min(1),
);
const bulletList = z.object({ type: z.literal('bulletList'), content: listItems });
const orderedList = z.object({
  type: z.literal('orderedList'),
  attrs: z.object({ start: z.int().min(0).max(1_000_000).default(1) }).optional(),
  content: listItems,
});
const block = z.discriminatedUnion('type', [paragraph, heading, bulletList, orderedList]);
const richTextDoc = z.object({ type: z.literal('doc'), content: z.array(block).min(1) });

/** Iterative, so hostile nesting is rejected before the recursive schema runs. */
function isWithinNestingLimit(root: unknown): boolean {
  let level: unknown[] = [root];
  for (let depth = 0; level.length > 0; depth++) {
    if (depth > MAX_NESTING) return false;
    level = level.flatMap((node) => {
      const content = (node as { content?: unknown } | null)?.content;
      return Array.isArray(content) ? content : [];
    });
  }
  return true;
}

export const richTextContent = z
  .custom<unknown>(isWithinNestingLimit, 'The document is nested too deeply.')
  .pipe(richTextDoc);

export const title = storableText
  .trim()
  .min(1, 'Title cannot be empty.')
  .max(TITLE_MAX_LENGTH, `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`);

const username = storableText.trim().toLowerCase().min(1, 'Username is required.').max(50);

export const EMPTY_DOC: RichTextNode = { type: 'doc', content: [{ type: 'paragraph' }] };

export const loginBody = z.object({ username });
export const shareBody = z.object({
  username,
  role: z.enum(SHARE_ROLES, 'The role must be viewer or editor.').optional(),
});
export const createDocumentBody = z.object({
  title: title.default('Untitled document'),
  content: richTextContent.optional(),
});
export const updateDocumentBody = z
  .object({
    version: z.int('A document version is required.').positive(),
    title: title.optional(),
    content: richTextContent.optional(),
  })
  .refine((b) => b.title !== undefined || b.content !== undefined, 'Nothing to update.');

export const isUuid = (value: string) => z.guid().safeParse(value).success;
