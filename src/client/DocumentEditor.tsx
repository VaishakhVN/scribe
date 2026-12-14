import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import { ArrowLeft, Check, Circle, CircleAlert, Eye, LoaderCircle, Share2 } from 'lucide-react';
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { DocumentDetail, RichTextNode, User } from '../shared/types';
import { Banner } from './Banner';
import { schemaExtensions } from './editorExtensions';
import { ShareDialog } from './ShareDialog';
import { TitleField } from './TitleField';
import { Toolbar } from './Toolbar';
import { type SaveProblem, useDocumentDraft } from './useDocumentDraft';

const extensions = [...schemaExtensions, Placeholder.configure({ placeholder: 'Start writing…' })];

export interface EditorHandle {
  isDirty: () => boolean;
  saveAll: () => Promise<boolean>;
  /** Selects the title of a new document, so that typing names it. */
  focusTitle: () => void;
}

interface Props {
  ref: Ref<EditorHandle>;
  document: DocumentDetail;
  users: User[];
  /** The workspace page that the back button returns to. */
  backTo: string;
  onBack: () => void;
  onSaved: () => void;
  onLoadLatest: () => void;
  onSaveCopy: (title: string, content: RichTextNode) => void;
}

/** Shows one document, editable unless the user is a viewer. The parent remounts it (via `key`) for each document it opens. */
export function DocumentEditor({
  ref,
  document,
  users,
  backTo,
  onBack,
  onSaved,
  onLoadLatest,
  onSaveCopy,
}: Props) {
  const [sharing, setSharing] = useState(false);
  const titleInput = useRef<HTMLTextAreaElement>(null);
  const isOwner = document.role === 'owner';
  const canEdit = document.role !== 'viewer';

  const editor = useEditor({
    extensions,
    content: document.content,
    editable: canEdit,
    editorProps: {
      attributes: {
        class: 'page',
        'aria-label': 'Document content',
        ...(canEdit
          ? { role: 'textbox', 'aria-multiline': 'true' }
          : { role: 'region', tabindex: '0' }), // focusable, so the keyboard can scroll it
      },
    },
    onUpdate: () => draft.contentChanged(),
  });
  const getContent = () => editor.getJSON() as RichTextNode;
  const draft = useDocumentDraft(document, getContent, onSaved);

  useImperativeHandle(ref, () => ({
    isDirty: draft.isDirty,
    saveAll: draft.saveAll,
    focusTitle: () => titleInput.current?.select(),
  }));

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
        <button
          className="icon-button"
          aria-label={`Back to ${backTo}`}
          title={`Back to ${backTo}`}
          onClick={onBack}
        >
          <ArrowLeft />
        </button>
        <div className="document-title">
          {isOwner ? (
            <TitleField
              ref={titleInput}
              value={draft.title}
              onChange={draft.setTitle}
              onDone={() => editor.commands.focus('start')}
            />
          ) : (
            <>
              <h1>{draft.title}</h1>
              <p className="shared-note">
                Shared by {document.owner.displayName}. You can{' '}
                {canEdit && draft.problem?.kind !== 'read-only'
                  ? 'edit the content.'
                  : 'read this document but not change it.'}
              </p>
            </>
          )}
        </div>
        <div className="document-actions">
          {canEdit ? (
            <SaveStatus dirty={draft.dirty} saving={draft.saving} failed={draft.problem !== null} />
          ) : (
            <span className="view-only">
              <Eye aria-hidden="true" /> View only
            </span>
          )}
          {isOwner && (
            <button className="button" onClick={() => setSharing(true)}>
              <Share2 /> Share
            </button>
          )}
          {canEdit && (
            <button
              className="button primary"
              title="Save (Ctrl+S)"
              disabled={!draft.dirty || draft.saving}
              onClick={() => void draft.save()}
            >
              Save
            </button>
          )}
        </div>
      </header>

      {draft.problem && (
        <SaveProblemBanner
          problem={draft.problem}
          onLoadLatest={onLoadLatest}
          onSaveCopy={() => onSaveCopy(draft.title, getContent())}
        />
      )}

      <div className="desk">
        {canEdit && <Toolbar editor={editor} />}
        <EditorContent editor={editor} className="sheet" />
      </div>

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
  const [tone, label, Icon] = props.saving
    ? (['saving', 'Saving…', LoaderCircle] as const)
    : props.dirty && props.failed
      ? (['failed', 'Not saved', CircleAlert] as const)
      : props.dirty
        ? (['unsaved', 'Unsaved changes', Circle] as const)
        : (['saved', 'All changes saved', Check] as const);
  return (
    <span role="status" className={`save-status ${tone}`}>
      <Icon aria-hidden="true" />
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
    'read-only': {
      heading: 'Your access is now view only',
      body: 'Your edits were not saved, but they are still here. Keep them in a document of your own, or discard them and open the shared version.',
    },
    'no-access': {
      heading: 'You no longer have access to this document',
      body: 'Your edits were not saved, but they are still here. You can keep them in a document of your own.',
    },
    error: { heading: 'Your changes were not saved', body: `${problem.message} Your edits are still here.` },
  }[problem.kind];

  return (
    <Banner
      tone="error"
      actions={
        problem.kind !== 'error' && (
          <>
            <button className="button" onClick={onSaveCopy}>
              Save my edits as a copy
            </button>
            {problem.kind !== 'no-access' && (
              <button className="button danger" onClick={onLoadLatest}>
                Discard my edits and load latest
              </button>
            )}
          </>
        )
      }
    >
      <strong>{text.heading}</strong>
      <p>{text.body}</p>
    </Banner>
  );
}
