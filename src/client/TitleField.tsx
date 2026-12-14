import { Pencil } from 'lucide-react';
import type { Ref } from 'react';
import { TITLE_MAX_LENGTH } from '../shared/limits';

interface Props {
  ref: Ref<HTMLTextAreaElement>;
  value: string;
  onChange: (title: string) => void;
  /** Called on Enter, which moves on to the document instead of adding a line. */
  onDone: () => void;
}

/** The owner's title: one logical line that wraps so that long titles stay readable. */
export function TitleField({ ref, value, onChange, onDone }: Props) {
  return (
    // The hidden copy in data-value sizes the box to the text; see .title-field in styles.css.
    <div className="title-field" data-value={value} title="Rename document">
      <textarea
        ref={ref}
        aria-label="Document title"
        rows={1}
        value={value}
        maxLength={TITLE_MAX_LENGTH}
        placeholder="Untitled document"
        onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={(event) => {
          // While composing (for example Japanese input), Enter confirms the composition.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onDone();
        }}
      />
      <Pencil aria-hidden="true" />
    </div>
  );
}
