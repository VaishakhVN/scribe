import { FileSearch, FilePlus2, Files, Plus, Search, Upload, Users } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { IMPORT_MAX_LABEL } from '../shared/limits';
import type {
  DocumentList,
  DocumentRole,
  DocumentSummary,
  RichTextNode,
  User,
} from '../shared/types';
import { Avatar } from './Avatar';
import { DocumentIcon, formatDate } from './documentDisplay';
import { documentsIn, type Place, PLACE_NAMES, searchByTitle } from './places';
import { BLANK, type Template, TEMPLATES } from './templates';

interface Props {
  place: Place;
  user: User;
  documents: DocumentList | undefined;
  onOpen: (id: string) => void;
  onCreate: (template: Template) => void;
  onImport: () => void;
}

const RECENT_COUNT = 8;

/** The workspace: Home, My documents and Shared with me. */
export function Library({ place, user, documents, onOpen, onCreate, onImport }: Props) {
  const [query, setQuery] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  // Closing a document removes the button that had focus, so continue from the heading.
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);

  const isHome = place === 'home';
  const searching = query.trim() !== '';
  const all = documents ? documentsIn(place, documents) : [];
  const found = searching ? searchByTitle(all, query) : isHome ? all.slice(0, RECENT_COUNT) : all;

  const search = (
    <label className="search">
      <Search aria-hidden="true" />
      <input
        ref={searchInput}
        type="search"
        aria-label={isHome ? 'Search all documents by title' : `Search ${PLACE_NAMES[place]} by title`}
        placeholder="Search by title"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </label>
  );

  const list = documents && (
    <>
      <p className="sr-only" role="status">
        {searching && `${found.length} ${found.length === 1 ? 'document' : 'documents'} found`}
      </p>
      {found.length > 0 ? (
        <DocumentTable documents={found} onOpen={onOpen} />
      ) : searching ? (
        <Empty icon={<FileSearch />} title={`No titles match “${query.trim()}”`}>
          <p>Search looks at the titles of documents you can open.</p>
          <button
            className="button"
            onClick={() => {
              setQuery('');
              searchInput.current?.focus();
            }}
          >
            Clear search
          </button>
        </Empty>
      ) : place === 'shared' ? (
        <Empty icon={<Users />} title="Nothing shared with you yet">
          <p>When someone gives you access to a document, it appears here.</p>
        </Empty>
      ) : (
        <Empty icon={<Files />} title="No documents yet">
          <p>Documents you create or import appear here.</p>
          {!isHome && (
            <button className="button" onClick={() => onCreate(BLANK)}>
              <FilePlus2 /> Create a document
            </button>
          )}
        </Empty>
      )}
      {isHome && !searching && all.length > RECENT_COUNT && (
        <p className="library-note">
          Showing the {RECENT_COUNT} most recent of {all.length}. Search to find the others.
        </p>
      )}
    </>
  );

  if (!isHome) {
    return (
      <div className="library">
        <header className="library-header">
          <div>
            <h1 ref={heading} tabIndex={-1}>
              {PLACE_NAMES[place]}
            </h1>
            <p>
              {place === 'mine'
                ? 'Only you can rename these or change who has access.'
                : 'Other people own these. Your access level decides whether you can edit.'}
            </p>
          </div>
          {search}
        </header>
        {list}
      </div>
    );
  }

  return (
    <div className="library">
      <header className="library-header">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            Hello, {user.displayName}
          </h1>
          <p>Start something new, or pick up where you left off.</p>
        </div>
      </header>

      <section aria-labelledby="start">
        <h2 id="start">Start something new</h2>
        <div className="starters">
          {TEMPLATES.map((template) => (
            <Starter
              key={template.name}
              name={template.name}
              description={template.description}
              onClick={() => onCreate(template)}
            >
              {template.document.content ? <Preview node={template.document.content} /> : <Plus />}
            </Starter>
          ))}
          <Starter
            name="Import a text file"
            description={`A .txt file, up to ${IMPORT_MAX_LABEL}`}
            onClick={onImport}
          >
            <Upload />
          </Starter>
        </div>
      </section>

      <section aria-labelledby="recent">
        <div className="section-header">
          <h2 id="recent">{searching ? 'Search results' : 'Recent documents'}</h2>
          {search}
        </div>
        {list}
      </section>
    </div>
  );
}

interface StarterProps {
  name: string;
  description: string;
  onClick: () => void;
  children: ReactNode;
}

/** A way to start a document, with a small picture of the page it creates. */
function Starter({ name, description, onClick, children }: StarterProps) {
  return (
    <button className="starter" onClick={onClick}>
      <span className="starter-desk" aria-hidden="true">
        <span className="starter-page">{children}</span>
      </span>
      <strong>{name}</strong>
      <small>{description}</small>
    </button>
  );
}

/** Draws the template's real content, so the picture cannot differ from the result. */
function Preview({ node }: { node: RichTextNode }) {
  if (node.type === 'text') return <span className={node.marks && 'preview-bold'}>{node.text}</span>;
  return (
    <span className={`preview-${node.type}`}>
      {node.content?.map((child, index) => <Preview key={index} node={child} />)}
    </span>
  );
}

const ACCESS: Record<DocumentRole, string> = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' };

interface DocumentTableProps {
  documents: DocumentSummary[];
  onOpen: (id: string) => void;
}

function DocumentTable({ documents, onOpen }: DocumentTableProps) {
  return (
    <>
      <div className="table-columns" aria-hidden="true">
        <span>Title</span>
        <span>Owner</span>
        <span>Your access</span>
        <span>Last saved</span>
      </div>
      <ul className="table">
        {documents.map((d) => (
          <li key={d.id}>
            <button onClick={() => onOpen(d.id)}>
              <span className="table-title" title={d.title}>
                <DocumentIcon role={d.role} />
                <span>{d.title}</span>
              </span>
              <span className="table-owner">
                <Avatar user={d.owner} />
                {d.role === 'owner' ? 'You' : d.owner.displayName}
              </span>
              <span>
                <span className={`badge ${d.role}`}>{ACCESS[d.role]}</span>
              </span>
              <span>{formatDate(d.updatedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <span aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      {children}
    </div>
  );
}
