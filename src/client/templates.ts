import type { RichTextNode } from '../shared/types';

export interface Template {
  name: string;
  description: string;
  /** Sent to the ordinary create-document endpoint. Omitted fields get the server's defaults. */
  document: { title?: string; content?: RichTextNode };
}

const paragraph = (text: string): RichTextNode => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});
const label = (text: string): RichTextNode => ({
  type: 'paragraph',
  content: [{ type: 'text', text: `${text}:`, marks: [{ type: 'bold' }] }, { type: 'text', text: ' ' }],
});
const heading = (text: string): RichTextNode => ({
  type: 'heading',
  attrs: { level: 2 },
  content: [{ type: 'text', text }],
});
const list = (type: 'bulletList' | 'orderedList', ...items: string[]): RichTextNode => ({
  type,
  content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
});

export const BLANK: Template = {
  name: 'Blank document',
  description: 'Start from an empty page',
  document: {},
};

export const MEETING_NOTES: Template = {
  name: 'Meeting notes',
  description: 'Agenda, decisions and actions',
  document: {
    title: 'Meeting notes',
    content: {
      type: 'doc',
      content: [
        label('Date'),
        label('Attendees'),
        heading('Agenda'),
        list('orderedList', 'First topic', 'Second topic'),
        heading('Decisions'),
        list('bulletList', 'What was decided, and why'),
        heading('Action items'),
        list('bulletList', 'Who does what, by when'),
      ],
    },
  },
};

export const PROJECT_BRIEF: Template = {
  name: 'Project brief',
  description: 'Goals, scope and milestones',
  document: {
    title: 'Project brief',
    content: {
      type: 'doc',
      content: [
        heading('Summary'),
        paragraph('What are we doing, and why now?'),
        heading('Goals'),
        list('bulletList', 'What success looks like', 'How we will measure it'),
        heading('Scope'),
        label('In scope'),
        label('Out of scope'),
        heading('Milestones'),
        list('orderedList', 'First milestone and date', 'Second milestone and date'),
        heading('Open questions'),
        list('bulletList', 'What we still need to find out'),
      ],
    },
  },
};

export const TEMPLATES = [BLANK, MEETING_NOTES, PROJECT_BRIEF];
