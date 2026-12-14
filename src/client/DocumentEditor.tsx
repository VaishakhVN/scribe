import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import { Share2 } from 'lucide-react';
import { type Ref, useEffect, useImperativeHandle, useState } from 'react';
import { TITLE_MAX_LENGTH } from '../shared/limits';
import type { DocumentDetail, RichTextNode, User } from '../shared/types';
import { schemaExtensions } from './editorExtensions';
import { ShareDialog } from './ShareDialog';
import { Toolbar } from './Toolbar';
import { type SaveProblem, useDocumentDraft } from './useDocumentDraft';

const extensions = [...schemaExtensions, Placeholder.configure({ placeholder: 'Start writing…' })];

export interface EditorHandle {
  isDirty: () => boolean;
  saveAll: () => Promise<boolean>;
}

interface Props {
  ref: Ref<EditorHandle>;
  document: DocumentDetail;
  users: User[];
  onSaved: () => void;
  onLoadLatest: () => void;
  onSaveCopy: (title: string, content: RichTextNode) => void;
}

/** Edits one document. The parent remounts it (via `key`) for each document it opens. */
export function DocumentEditor({ ref, document, users, onSaved, onLoadLatest, onSaveCopy }: Props) {
  const [sharing, setSharing] = useState(false);
  const isOwner = document.role === 'owner';

  const editor = useEditor({
    extensions,
    content: document.content,
    editorProps: {
      attributes: {
        class: 'page',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Document content',
      },
    },
    onUpdate: () => draft.contentChanged(),
  });
  const getContent = () => editor.getJSON() as RichTextNode;
  const draft = useDocumentDraft(document, getContent, onSaved);

  useImperativeHandle(ref, () => ({ isDirty: draft.isDirty, saveAll: draft.saveAll }));

  // Ctrl+S / Cmd+S saves instead of opening the browser's save dialog.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void draft.save();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // The browser asks for confirmation before closing or reloading the tab.
  useEffect(() => {
    if (!draft.dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [draft.dirty]);

  return (
    <article className="document">
      <header className="document-header">
        <div className="document-title">
          {isOwner ? (
            <input
              aria-label="Document title"
              value={draft.title}
              maxLength={TITLE_MAX_LENGTH}
              placeholder="Untitled document"
              onChange={(event) => draft.setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') editor.commands.focus('start');
              }}
            />
          ) : (
            <>
              <h1>{draft.title}</h1>
              <p className="shared-note">
                Shared by {document.owner.displayName}. You can edit the content.
              </p>
            </>
          )}
        </div>
        <div className="document-actions">
          <SaveStatus dirty={draft.dirty} saving={draft.saving} failed={draft.problem !== null} />
          {isOwner && (
            <button className="button" onClick={() => setSharing(true)}>
              <Share2 /> Share
            </button>
          )}
          <button
            className="button primary"
            title="Save (Ctrl+S)"
            disabled={!draft.dirty || draft.saving}
            onClick={() => void draft.save()}
          >
            Save
          </button>
        </div>
      </header>

      {draft.problem && (
        <SaveProblemBanner
          problem={draft.problem}
          onLoadLatest={onLoadLatest}
          onSaveCopy={() => onSaveCopy(draft.title, getContent())}
        />
      )}

      <Toolbar editor={editor} />
      <EditorContent editor={editor} className="page-area" />

      {sharing && (
        <ShareDialog
          document={draft.saved}
          users={users}
          hasUnsavedChanges={draft.dirty}
          onClose={() => setSharing(false)}
        />
      )}
    </article>
  );
}

function SaveStatus(props: { dirty: boolean; saving: boolean; failed: boolean }) {
  const [tone, label] = props.saving
    ? ['saving', 'Saving…']
    : props.dirty && props.failed
      ? ['failed', 'Not saved']
      : props.dirty
        ? ['unsaved', 'Unsaved changes']
        : ['saved', 'All changes saved'];
  return (
    <span role="status" className={`save-status ${tone}`}>
      {label}
    </span>
  );
}

interface SaveProblemBannerProps {
  problem: SaveProblem;
  onLoadLatest: () => void;
  onSaveCopy: () => void;
}

function SaveProblemBanner({ problem, onLoadLatest, onSaveCopy }: SaveProblemBannerProps) {
  const text = {
    conflict: {
      heading: 'Someone else saved a newer version',
      body: 'Your edits were not saved, and the newer version was not overwritten. Your edits are still here. Keep them in a separate document, or discard them and open the latest version.',
    },
    'no-access': {
      heading: 'You no longer have access to this document',
      body: 'Your edits were not saved, but they are still here. You can keep them in a document of your own.',
    },
    error: { heading: 'Your changes were not saved', body: `${problem.message} Your edits are still here.` },
  }[problem.kind];

  return (
    <div className="banner error" role="alert">
      <div>
        <strong>{text.heading}</strong>
        <p>{text.body}</p>
      </div>
      {problem.kind !== 'error' && (
        <div className="banner-actions">
          <button className="button" onClick={onSaveCopy}>
            Save my edits as a copy
          </button>
          {problem.kind === 'conflict' && (
            <button className="button danger" onClick={onLoadLatest}>
              Discard my edits and load latest
            </button>
          )}
        </div>
      )}
    </div>
  );
}
