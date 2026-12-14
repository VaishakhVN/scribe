import { type Editor, useEditorState } from '@tiptap/react';
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';

type HeadingLevel = 1 | 2 | 3;
const HEADING_LEVELS: HeadingLevel[] = [1, 2, 3];

export function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      heading: HEADING_LEVELS.find((level) => e.isActive('heading', { level })) ?? 0,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();

  function setStyle(value: string) {
    const level = Number(value) as HeadingLevel | 0;
    if (level === 0) run().setParagraph().run();
    else run().setHeading({ level }).run();
  }

  return (
    <div className="toolbar" role="group" aria-label="Formatting">
      <select
        aria-label="Text style"
        value={state.heading}
        onChange={(event) => setStyle(event.target.value)}
      >
        <option value={0}>Paragraph</option>
        {HEADING_LEVELS.map((level) => (
          <option key={level} value={level}>
            Heading {level}
          </option>
        ))}
      </select>
      <span className="divider" />
      <ToolButton label="Bold" keys="Ctrl+B" active={state.bold} onClick={() => run().toggleBold().run()}>
        <Bold />
      </ToolButton>
      <ToolButton
        label="Italic"
        keys="Ctrl+I"
        active={state.italic}
        onClick={() => run().toggleItalic().run()}
      >
        <Italic />
      </ToolButton>
      <ToolButton
        label="Underline"
        keys="Ctrl+U"
        active={state.underline}
        onClick={() => run().toggleUnderline().run()}
      >
        <Underline />
      </ToolButton>
      <span className="divider" />
      <ToolButton
        label="Bulleted list"
        active={state.bulletList}
        onClick={() => run().toggleBulletList().run()}
      >
        <List />
      </ToolButton>
      <ToolButton
        label="Numbered list"
        active={state.orderedList}
        onClick={() => run().toggleOrderedList().run()}
      >
        <ListOrdered />
      </ToolButton>
      <span className="divider" />
      <ToolButton label="Undo" keys="Ctrl+Z" disabled={!state.canUndo} onClick={() => run().undo().run()}>
        <Undo2 />
      </ToolButton>
      <ToolButton label="Redo" keys="Ctrl+Y" disabled={!state.canRedo} onClick={() => run().redo().run()}>
        <Redo2 />
      </ToolButton>
    </div>
  );
}

interface ToolButtonProps {
  label: string;
  keys?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ToolButton({ label, keys, active, disabled, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      className="tool"
      aria-label={label}
      aria-pressed={active}
      title={keys ? `${label} (${keys})` : label}
      disabled={disabled}
      // Keeps the text selection when the button is clicked.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
