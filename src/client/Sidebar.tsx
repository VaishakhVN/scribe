import { FilePlus2, Files, House, Upload, Users } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { IMPORT_MAX_LABEL } from '../shared/limits';
import type { DocumentList, DocumentSummary, User } from '../shared/types';
import { Brand } from './Brand';
import { DocumentIcon } from './documentDisplay';
import { type Place, PLACE_NAMES } from './places';
import { SandboxNotice } from './SandboxNotice';
import { ThemeToggle } from './theme';

interface Props {
  user: User;
  users: User[];
  documents: DocumentList | undefined;
  listError: string | undefined;
  /** The workspace page on screen, or undefined while a document is open. */
  place: Place | undefined;
  openId: string | undefined;
  fileInput: RefObject<HTMLInputElement | null>;
  onGo: (place: Place) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: (file: File) => void;
  onSwitchUser: (username: string) => void;
  onRetryList: () => void;
}

export function Sidebar(props: Props) {
  const { user, users, documents, listError, place, openId, fileInput, onGo, onOpen } = props;

  return (
    <nav id="sidebar" className="sidebar" aria-label="Documents">
      <div className="brand-row">
        <Brand />
        <ThemeToggle />
      </div>
      <div className="sidebar-actions">
        <button className="button primary" onClick={props.onNew}>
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
        <button
          className="nav-item"
          aria-current={place === 'home' ? 'page' : undefined}
          onClick={() => onGo('home')}
        >
          <House /> {PLACE_NAMES.home}
        </button>
        <Section
          name="mine"
          icon={<Files />}
          place={place}
          documents={documents?.owned}
          openId={openId}
          onGo={onGo}
          onOpen={onOpen}
        />
        <Section
          name="shared"
          icon={<Users />}
          place={place}
          documents={documents?.shared}
          openId={openId}
          onGo={onGo}
          onOpen={onOpen}
        />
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
          No passwords. To use two people at once, open one of them in a private window.
        </p>
        <SandboxNotice />
      </div>
    </nav>
  );
}

interface SectionProps {
  name: 'mine' | 'shared';
  icon: ReactNode;
  place: Place | undefined;
  documents: DocumentSummary[] | undefined;
  openId: string | undefined;
  onGo: (place: Place) => void;
  onOpen: (id: string) => void;
}

/** A link to one page of the workspace, with that page's documents under it. */
function Section({ name, icon, place, documents, openId, onGo, onOpen }: SectionProps) {
  return (
    <section aria-label={PLACE_NAMES[name]}>
      <button
        className="nav-item"
        aria-current={place === name ? 'page' : undefined}
        onClick={() => onGo(name)}
      >
        {icon} {PLACE_NAMES[name]}
        <span className="count" aria-hidden="true">
          {documents?.length}
        </span>
      </button>
      <ul>
        {documents?.map((d) => (
          <li key={d.id}>
            <button
              className="document-link"
              aria-current={d.id === openId ? 'page' : undefined}
              onClick={() => onOpen(d.id)}
            >
              <DocumentIcon role={d.role} />
              <span className="name" title={d.title}>
                {d.title}
              </span>
              {d.role === 'viewer' && <span className="sr-only">View only</span>}
              {d.role !== 'owner' && <small>{d.owner.displayName}</small>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
