import { useRef, useState } from 'react';
import type { DocumentDetail, RichTextNode } from '../shared/types';
import { api, errorMessage, hasCode } from './api';

export interface SaveProblem {
  /** Only `error` can be fixed by retrying. */
  kind: 'conflict' | 'read-only' | 'no-access' | 'error';
  message: string;
}

/**
 * Tracks unsaved edits to one open document and saves them explicitly.
 *
 * `live` is the source of truth because saves finish after later keystrokes;
 * `view` is a copy of it for rendering.
 */
export function useDocumentDraft(
  initial: DocumentDetail,
  getContent: () => RichTextNode,
  onSaved: () => void,
) {
  const live = useRef({ saved: initial, title: initial.title, revision: 0, savedRevision: 0 });
  const inFlight = useRef<Promise<boolean> | null>(null);
  const [view, setView] = useState({ saved: initial, title: initial.title, dirty: false });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SaveProblem | null>(null);

  function isDirty() {
    const { saved, title, revision, savedRevision } = live.current;
    return title !== saved.title || revision !== savedRevision;
  }

  function sync() {
    setView({ saved: live.current.saved, title: live.current.title, dirty: isDirty() });
  }

  function setTitle(title: string) {
    live.current.title = title;
    sync();
  }

  function contentChanged() {
    live.current.revision += 1;
    sync();
  }

  async function sendSave(): Promise<boolean> {
    const draft = live.current;
    const { saved, title, revision } = draft;
    setSaving(true);
    setProblem(null);
    try {
      const result = await api.updateDocument(saved.id, {
        version: saved.version,
        ...(title !== saved.title && { title }),
        ...(revision !== draft.savedRevision && { content: getContent() }),
      });
      draft.saved = result;
      // Anything typed while the request was running stays marked as unsaved.
      draft.savedRevision = revision;
      if (draft.title === title) draft.title = result.title;
      onSaved();
      return true;
    } catch (err) {
      const kind = hasCode(err, 'VERSION_CONFLICT')
        ? 'conflict'
        : hasCode(err, 'DOCUMENT_NOT_FOUND')
          ? 'no-access'
          : hasCode(err, 'READ_ONLY')
            ? 'read-only'
            : 'error';
      setProblem({ kind, message: errorMessage(err) });
      return false;
    } finally {
      setSaving(false);
      sync();
    }
  }

  /** Saves once, or joins the save already running. Resolves to false on failure. */
  async function save(): Promise<boolean> {
    if (inFlight.current) return inFlight.current;
    if (!isDirty()) return true;
    inFlight.current = sendSave().finally(() => {
      inFlight.current = null;
    });
    return inFlight.current;
  }

  /** Used before leaving: also saves edits made while an earlier save was running. */
  async function saveAll(): Promise<boolean> {
    while (isDirty()) {
      if (!(await save())) return false;
    }
    return true;
  }

  return { ...view, saving, problem, setTitle, contentChanged, isDirty, save, saveAll };
}
