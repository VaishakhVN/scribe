import StarterKit from '@tiptap/starter-kit';

/**
 * The rich-text schema. It must match the allowlist in src/server/validation.ts;
 * tests/editor-contract.test.ts fails if the two drift apart.
 */
export const schemaExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
    // Would append a paragraph on load and mark an untouched document as changed.
    trailingNode: false,
  }),
];
