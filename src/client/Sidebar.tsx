import { FilePlus2, Upload } from 'lucide-react';
import type { RefObject } from 'react';
import { IMPORT_MAX_LABEL } from '../shared/limits';
import type { DocumentList, DocumentSummary, User } from '../shared/types';
import { Brand } from './Brand';
import { DocumentIcon, formatDate } from './documentDisplay';
import { SandboxNotice } from './SandboxNotice';
import { TwoUserTip } from './TwoUserTip';

interface Props {
  user: User;
  users: User[];
  documents: DocumentList | undefined;
  listError: string | undefined;
  openId: string | undefined;
  fileInput: RefObject<HTMLInputElement | null>;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: (file: File) => void;
  onSwitchUser: (username: string) => void;
  onRetryList: () => void;
}

export function Sidebar(props: Props) {
  const { user, users, documents, listError, openId, fileInput, onOpen } = props;

  return (
    <nav id="sidebar" className="sidebar" aria-label="Documents">
      <Brand />
      <div className="sidebar-actions">
        <button className="button" onClick={props.onNew}>
          <FilePlus2 /> New document
        </button>
        <button
          className="button quiet"
          aria-describedby="import-help"
          onClick={() => fileInput.current!.click()}
        >
          <Upload /> Import file
        </button>
        <span id="import-help" className="hint">
          .txt, up to {IMPORT_MAX_LABEL}
        </span>
        <input
          ref={fileInput}
          type="file"
          accept=".txt,text/plain"
          hidden
          aria-label="Text file to import"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ''; // lets the same file be chosen again
            if (file) props.onImport(file);
          }}
        />
      </div>

      <div className="document-lists">
        {listError && (
          <div className="list-error" role="alert">
            <p>{listError}</p>
            <button className="button" onClick={props.onRetryList}>
              Try again
            </button>
          </div>
        )}
        {!documents && !listError && <p className="hint">Loading documents…</p>}
        {documents && (
          <>
            <Section
              heading="Owned by me"
              empty="Nothing yet. Create a document or import a text file."
              documents={documents.owned}
              openId={openId}
              onOpen={onOpen}
            />
            <Section
              heading="Shared with me"
              empty="Nobody has shared a document with you."
              documents={documents.shared}
              openId={openId}
              onOpen={onOpen}
            />
          </>
        )}
      </div>

      <div className="demo-user">
        <h2 id="demo-user">Demo user</h2>
        {/* Buttons, not a menu: arrow keys in a closed menu would switch user at once. */}
        <div
          className="user-switch"
          role="group"
          aria-labelledby="demo-user"
          aria-describedby="demo-user-help"
        >
          {users.map((u) => (
            <button
              key={u.id}
              aria-pressed={u.id === user.id}
              onClick={() => u.id !== user.id && props.onSwitchUser(u.username)}
            >
              {u.displayName}
            </button>
          ))}
        </div>
        <p id="demo-user-help" className="hint">
          No passwords: demo sign-in only.
        </p>
        <TwoUserTip />
        <SandboxNotice />
      </div>
    </nav>
  );
}

interface SectionProps {
  heading: string;
  empty: string;
  documents: DocumentSummary[];
  openId: string | undefined;
  onOpen: (id: string) => void;
}

function Section({ heading, empty, documents, openId, onOpen }: SectionProps) {
  return (
    <section aria-label={heading}>
      <h2>{heading}</h2>
      {documents.length === 0 && <p className="hint">{empty}</p>}
      <ul>
        {documents.map((d) => (
          <li key={d.id}>
            <button
              className="document-link"
              aria-current={d.id === openId ? 'page' : undefined}
              onClick={() => onOpen(d.id)}
            >
              <DocumentIcon role={d.role} />
              <span className="document-link-text">
                <span className="name" title={d.title}>
                  {d.title}
                </span>
                <small>
                  {d.role !== 'owner' && `${d.owner.displayName} · `}
                  {d.role === 'viewer' && 'View only · '}
                  {formatDate(d.updatedAt)}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
