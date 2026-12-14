/** Converts an uploaded .txt file into a document. The text is never parsed as HTML. */
import { IMPORT_MAX_LABEL, TITLE_MAX_LENGTH } from '../shared/limits.js';
import type { RichTextNode } from '../shared/types.js';
import { ApiError } from './errors.js';

// Leaves room for editing: saves are limited to 1 MB of JSON.
const MAX_CONTENT_JSON_BYTES = 800_000;

function decode(bytes: Buffer): string {
  // Windows Notepad can save UTF-16 ("Unicode"), marked by these two bytes.
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8';
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new ApiError(400, 'FILE_NOT_TEXT', 'This file is not UTF-8 text. Save it as UTF-8 and try again.');
  }
  if (text.includes('\0')) {
    throw new ApiError(400, 'FILE_NOT_TEXT', 'This file does not contain plain text.');
  }
  return text;
}

/** Blank lines separate paragraphs; single line breaks are kept inside them. */
function toContent(text: string): RichTextNode {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n(?:[ \t]*\n)+/)
    .map((block) => block.replace(/^\n+|\n+$/g, ''))
    .filter((block) => block.trim() !== '');
  return {
    type: 'doc',
    content: paragraphs.map((block) => ({
      type: 'paragraph',
      content: block.split('\n').flatMap((line, index): RichTextNode[] => [
        ...(index > 0 ? [{ type: 'hardBreak' }] : []),
        ...(line !== '' ? [{ type: 'text', text: line }] : []),
      ]),
    })),
  };
}

export function importTextFile(
  fileName: string,
  bytes: Buffer,
): { title: string; content: RichTextNode } {
  if (!/\.txt$/i.test(fileName)) {
    throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'Only plain-text .txt files can be imported.');
  }
  const text = decode(bytes);
  if (text.trim() === '') {
    throw new ApiError(400, 'FILE_EMPTY', 'This file is empty, so there is nothing to import.');
  }
  const content = toContent(text);
  if (Buffer.byteLength(JSON.stringify(content)) > MAX_CONTENT_JSON_BYTES) {
    throw new ApiError(
      413,
      'PAYLOAD_TOO_LARGE',
      `This file has too many lines to import, even though it is under ${IMPORT_MAX_LABEL}.`,
    );
  }
  const name = fileName.replace(/\.txt$/i, '').trim();
  return { title: name.slice(0, TITLE_MAX_LENGTH).toWellFormed() || 'Imported document', content };
}
