import { FilePlus2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { IMPORT_MAX_LABEL } from '../shared/limits';
import type { DocumentList, DocumentSummary, User } from '../shared/types';
import { Brand } from './Brand';
import { SandboxNotice } from './SandboxNotice';
import { TwoUserTip } from './TwoUserTip';

interface Props {
  user: User;
  users: User[];
  documents: DocumentList | undefined;
  listError: string | undefined;
  openId: string | undefined;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: (file: File) => void;
  onSwitchUser: (username: string) => void;
  onRetryList: () => void;
}

export function Sidebar(props: Props) {
  const { user, users, documents, listError, openId, onOpen } = props;
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <nav id="sidebar" className="sidebar" aria-label="Documents">
      <Brand />
      <div className="sidebar-actions">
        <button className="button primary" onClick={props.onNew}>
          <FilePlus2 /> New document
        </button>
        <button
          className="button"
          aria-describedby="import-help"
          onClick={() => fileInput.current!.click()}
        >
          <Upload /> Import file
        </button>
        <p id="import-help" className="hint">
          Plain text only (.txt), up to {IMPORT_MAX_LABEL}
        </p>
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
        <label htmlFor="demo-user">Demo user</label>
        <select
          id="demo-user"
          value={user.username}
          aria-describedby="demo-user-help"
          onChange={(event) => props.onSwitchUser(event.target.value)}
        >
          {users.map((u) => (
            <option key={u.id} value={u.username}>
              {u.displayName}
            </option>
          ))}
        </select>
        <p id="demo-user-help" className="hint">
          Switching needs no password. It is not real authentication.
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

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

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
              <span className="name" title={d.title}>
                {d.title}
              </span>
              <small>
                {d.role === 'editor' && `From ${d.owner.displayName} · `}
                {dateFormat.format(new Date(d.updatedAt))}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
