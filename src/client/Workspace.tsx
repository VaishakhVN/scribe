import { Menu, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IMPORT_MAX_BYTES, IMPORT_MAX_LABEL, TITLE_MAX_LENGTH } from '../shared/limits';
import type { DocumentDetail, DocumentList, User } from '../shared/types';
import { api, errorMessage, hasCode } from './api';
import { Banner } from './Banner';
import { DocumentEditor, type EditorHandle } from './DocumentEditor';
import { Library } from './Library';
import { type Place, PLACE_NAMES } from './places';
import { Sidebar } from './Sidebar';
import { BLANK } from './templates';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

type View =
  | { kind: 'library' }
  | { kind: 'loading'; id: string }
  | { kind: 'failed'; id: string; message: string; canRetry: boolean }
  | { kind: 'open'; document: DocumentDetail };

interface Props {
  user: User;
  users: User[];
  sessionLost: string | undefined;
  signIn: (username: string) => Promise<void>;
}

const idFromUrl = () => /^\/d\/([^/]+)$/.exec(window.location.pathname)?.[1];

/** The address bar follows the open document, so a refresh reopens it. */
const showInUrl = (id?: string) => window.history.replaceState(null, '', id ? `/d/${id}` : '/');

function checkImportFile(file: File): string | undefined {
  if (!/\.txt$/i.test(file.name)) {
    return `“${file.name}” cannot be imported. Only plain-text .txt files are supported.`;
  }
  if (file.size === 0) return `“${file.name}” is empty, so there is nothing to import.`;
  if (file.size > IMPORT_MAX_BYTES) {
    return `“${file.name}” is too large. Files can be up to ${IMPORT_MAX_LABEL}.`;
  }
  return undefined;
}

export function Workspace({ user, users, sessionLost, signIn }: Props) {
  const [documents, setDocuments] = useState<DocumentList>();
  const [listError, setListError] = useState<string>();
  const [view, setView] = useState<View>({ kind: 'library' });
  /** The page shown when no document is open, and the one that closing a document returns to. */
  const [place, setPlace] = useState<Place>('home');
  const [notice, setNotice] = useState<{ tone: 'error' | 'info'; text: string }>();
  const [pendingLeave, setPendingLeave] = useState<{ proceed: () => void }>();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const editorRef = useRef<EditorHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const latestOpen = useRef(0);

  const refreshList = useCallback(async () => {
    try {
      const list = await api.listDocuments();
      setDocuments(list);
      setListError(undefined);
      return list;
    } catch (err) {
      setListError(errorMessage(err));
      return undefined;
    }
  }, []);

  const openDocument = useCallback(async (id: string) => {
    const request = ++latestOpen.current;
    setMenuOpen(false);
    setNotice(undefined);
    setView({ kind: 'loading', id });
    showInUrl(id);
    let next: View;
    try {
      next = { kind: 'open', document: await api.getDocument(id) };
    } catch (err) {
      const canRetry = !hasCode(err, 'DOCUMENT_NOT_FOUND');
      next = { kind: 'failed', id, message: errorMessage(err), canRetry };
    }
    // Ignore the response if another document was chosen in the meantime.
    if (request === latestOpen.current) setView(next);
  }, []);

  useEffect(() => {
    void refreshList();
    const id = idFromUrl();
    if (id) void openDocument(id);
    else showInUrl();
  }, [refreshList, openDocument]);

  // Picks up sharing changes made while this tab was in the background.
  useEffect(() => {
    const onFocus = async () => {
      const list = await refreshList();
      if (!list || view.kind !== 'open') return;
      const { id, role, owner } = view.document;
      const listed = [...list.owned, ...list.shared].find((d) => d.id === id);
      // Unsaved edits are never replaced: saving them explains the change instead.
      if (!listed || listed.role === role || editorRef.current?.isDirty()) return;

      const request = latestOpen.current;
      const document = await api.getDocument(id).catch(() => undefined);
      if (!document || request !== latestOpen.current || editorRef.current?.isDirty()) return;
      setView({ kind: 'open', document });
      const change = document.role === 'viewer' ? 'can now only view' : 'can now edit';
      setNotice({ tone: 'info', text: `${owner.displayName} changed your access. You ${change} this document.` });
    };
    const listener = () => void onFocus();
    window.addEventListener('focus', listener);
    return () => window.removeEventListener('focus', listener);
  }, [refreshList, view]);

  // Tells apart the tabs and windows of different users.
  const openId = view.kind === 'open' ? view.document.id : view.kind === 'library' ? undefined : view.id;
  const openTitle =
    view.kind === 'open'
      ? ([...(documents?.owned ?? []), ...(documents?.shared ?? [])].find((d) => d.id === openId)
          ?.title ?? view.document.title)
      : view.kind === 'library' && place !== 'home'
        ? PLACE_NAMES[place]
        : undefined;
  useEffect(() => {
    document.title = [openTitle, user.displayName, 'Scribe'].filter(Boolean).join(' · ');
    return () => {
      document.title = 'Scribe';
    };
  }, [openTitle, user.displayName]);

  // On narrow screens, keyboard focus follows the menu in and back out.
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuWasOpen = useRef(false);
  useEffect(() => {
    if (menuOpen) document.querySelector<HTMLElement>('#sidebar button')?.focus();
    else if (menuWasOpen.current) menuButton.current?.focus();
    menuWasOpen.current = menuOpen;
  }, [menuOpen]);

  // Waits for `busy` to end, because nothing can take focus while the page is inert.
  const focusNewTitle = useRef(false);
  useEffect(() => {
    if (busy || !focusNewTitle.current) return;
    focusNewTitle.current = false;
    editorRef.current?.focusTitle();
  }, [busy]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  /** Every action that would close the open document goes through here. */
  function leaveDocument(proceed: () => void) {
    if (editorRef.current?.isDirty()) setPendingLeave({ proceed });
    else proceed();
  }

  /** Blocks input while running, so nothing can be typed into a document about to close. */
  async function runBlocking(action: () => Promise<void>) {
    setBusy(true);
    setNotice(undefined);
    try {
      await action();
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  function showNewDocument(document: DocumentDetail) {
    latestOpen.current++;
    setView({ kind: 'open', document });
    showInUrl(document.id);
    setMenuOpen(false);
    void refreshList();
  }

  const goTo = (next: Place) =>
    leaveDocument(() => {
      latestOpen.current++; // ignores a document that is still loading
      setPlace(next);
      setView({ kind: 'library' });
      setNotice(undefined);
      setMenuOpen(false);
      showInUrl();
      void refreshList();
    });

  const createDocument = (template = BLANK) =>
    leaveDocument(
      () =>
        void runBlocking(async () => {
          showNewDocument(await api.createDocument(template.document));
          focusNewTitle.current = true;
        }),
    );

  function importFile(file: File) {
    const invalid = checkImportFile(file);
    if (invalid) {
      setMenuOpen(false);
      setNotice({ tone: 'error', text: invalid });
      return;
    }
    leaveDocument(
      () =>
        void runBlocking(async () => {
          showNewDocument(await api.importFile(file));
          setNotice({ tone: 'info', text: `Imported “${file.name}” as a new document.` });
        }),
    );
  }

  const switchUser = (username: string) =>
    leaveDocument(() => void runBlocking(() => signIn(username)));

  return (
    <div className={`workspace ${menuOpen ? 'menu-open' : ''}`} inert={busy} aria-busy={busy}>
      <Sidebar
        user={user}
        users={users}
        documents={documents}
        listError={listError}
        place={view.kind === 'library' ? place : undefined}
        openId={openId}
        fileInput={fileInput}
        onOpen={(id) => leaveDocument(() => void openDocument(id))}
        onGo={goTo}
        onNew={() => createDocument()}
        onImport={importFile}
        onSwitchUser={switchUser}
        onRetryList={() => void refreshList()}
      />
      <button
        className="backdrop"
        aria-label="Close document list"
        onClick={() => setMenuOpen(false)}
      />

      <main className="main" inert={menuOpen}>
        <div className="mobile-bar">
          <button
            ref={menuButton}
            className="button"
            aria-expanded={menuOpen}
            aria-controls="sidebar"
            onClick={() => setMenuOpen(true)}
          >
            <Menu /> Documents
          </button>
          <span>{user.displayName}</span>
          <button
            className="button primary icon-only"
            aria-label="New document"
            onClick={() => createDocument()}
          >
            <Plus />
          </button>
        </div>

        {sessionLost && (
          <Banner
            tone="error"
            actions={
              <button
                className="button"
                onClick={() =>
                  void runBlocking(async () => {
                    await signIn(user.username);
                    await refreshList();
                  })
                }
              >
                Continue as {user.displayName}
              </button>
            }
          >
            <strong>{sessionLost}</strong>
            <p>
              Tabs in one browser share a single demo user. Nothing can be saved here until you
              continue as {user.displayName}. Use a private window to work as two users at once.
            </p>
          </Banner>
        )}
        {notice && (
          <Banner
            tone={notice.tone}
            actions={
              <button className="button" onClick={() => setNotice(undefined)}>
                Dismiss
              </button>
            }
          >
            <p>{notice.text}</p>
          </Banner>
        )}

        {view.kind === 'library' && (
          <Library
            key={place} // starts each page with an empty search
            place={place}
            user={user}
            documents={documents}
            onOpen={(id) => void openDocument(id)}
            onCreate={createDocument}
            onImport={() => fileInput.current!.click()}
          />
        )}
        {view.kind === 'loading' && (
          <p className="centered" role="status">
            Opening document…
          </p>
        )}
        {view.kind === 'failed' && (
          <div className="centered" role="alert">
            <h1>This document could not be opened</h1>
            <p>{view.message}</p>
            {view.canRetry && (
              <button className="button primary" onClick={() => void openDocument(view.id)}>
                Try again
              </button>
            )}
            <button className="button" onClick={() => goTo(place)}>
              Back to {PLACE_NAMES[place]}
            </button>
          </div>
        )}
        {view.kind === 'open' && (
          <DocumentEditor
            // Includes the version and role so that loading a changed document starts afresh.
            key={`${view.document.id}:${view.document.version}:${view.document.role}`}
            ref={editorRef}
            document={view.document}
            users={users}
            backTo={PLACE_NAMES[place]}
            onBack={() => goTo(place)}
            onSaved={() => void refreshList()}
            onLoadLatest={() => void openDocument(view.document.id)}
            onSaveCopy={(title, content) =>
              void runBlocking(async () => {
                const suffix = ' (my copy)';
                const base = title.trim().slice(0, TITLE_MAX_LENGTH - suffix.length).toWellFormed();
                const copy = await api.createDocument({
                  title: `${base || 'Untitled document'}${suffix}`,
                  content,
                });
                showNewDocument(copy);
              })
            }
          />
        )}
      </main>

      {pendingLeave && (
        <UnsavedChangesDialog
          onCancel={() => setPendingLeave(undefined)}
          onDiscard={() => {
            setPendingLeave(undefined);
            pendingLeave.proceed();
          }}
          onSave={async () => {
            const saved = await editorRef.current!.saveAll();
            setPendingLeave(undefined);
            // On failure the editor stays open and explains the problem.
            if (saved) pendingLeave.proceed();
          }}
        />
      )}
    </div>
  );
}
