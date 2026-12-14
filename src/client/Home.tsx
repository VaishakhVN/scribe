import { FilePlus2, Upload } from 'lucide-react';
import type { DocumentList, DocumentRole, User } from '../shared/types';
import { Avatar } from './Avatar';
import { DocumentIcon, formatDate } from './documentDisplay';

interface Props {
  user: User;
  documents: DocumentList | undefined;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: () => void;
}

const RECENT_COUNT = 8;
const ACCESS: Record<DocumentRole, string> = {
  owner: 'Full access',
  editor: 'Can edit',
  viewer: 'View only',
};

/** Shown when no document is open. */
export function Home({ user, documents, onOpen, onNew, onImport }: Props) {
  const recent = documents
    ? [...documents.owned, ...documents.shared]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT_COUNT)
    : [];

  return (
    <div className="home">
      <header className="home-header">
        <div>
          <h1>Hello, {user.displayName}</h1>
          <p>Pick up where you left off, or start something new.</p>
        </div>
        <div className="home-actions">
          <button className="button" onClick={onImport}>
            <Upload /> Import a text file
          </button>
          <button className="button primary" onClick={onNew}>
            <FilePlus2 /> New document
          </button>
        </div>
      </header>

      {documents && (
        <section aria-labelledby="recent">
          <h2 id="recent">Recent documents</h2>
          {recent.length === 0 ? (
            <p className="home-empty">
              No documents yet. Ones you create, import or are given access to appear here.
            </p>
          ) : (
            <>
              <div className="recent-columns" aria-hidden="true">
                <span>Title</span>
                <span>Owner</span>
                <span>Access</span>
                <span>Last saved</span>
              </div>
              <ul className="recent">
                {recent.map((d) => (
                  <li key={d.id}>
                    <button onClick={() => onOpen(d.id)}>
                      <span className="recent-title" title={d.title}>
                        <DocumentIcon role={d.role} />
                        <span>{d.title}</span>
                      </span>
                      <span className="recent-owner">
                        <Avatar user={d.owner} />
                        {d.role === 'owner' ? 'You' : d.owner.displayName}
                      </span>
                      <span>{ACCESS[d.role]}</span>
                      <span>{formatDate(d.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
