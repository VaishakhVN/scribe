/** Milestone 1 connectivity check. Milestone 2 replaces this with the workspace. */
import { useEffect, useState } from 'react';
import type { DocumentList, DocumentSummary, User } from '../shared/types';
import { api } from './api';

export function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [status, setStatus] = useState('Connecting…');
  const [error, setError] = useState<string>();
  const [session, setSession] = useState<{ user: User; documents: DocumentList }>();

  useEffect(() => {
    Promise.all([api.health(), api.demoUsers()])
      .then(([health, demo]) => {
        setStatus(`API ${health.status}, database ${health.database}`);
        setUsers(demo.users);
      })
      .catch((err: Error) => {
        setStatus('Not connected');
        setError(err.message);
      });
  }, []);

  async function signIn(username: string) {
    setError(undefined);
    try {
      const { user } = await api.signIn(username);
      setSession({ user, documents: await api.documents() });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main>
      <h1>Draftspace</h1>
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
      <p>Demo sign-in, no password required:</p>
      <div className="users">
        {users.map((u) => (
          <button
            key={u.id}
            aria-pressed={u.id === session?.user.id}
            onClick={() => void signIn(u.username)}
          >
            {u.displayName}
          </button>
        ))}
      </div>
      {session && (
        <>
          <Documents heading="Owned by me" documents={session.documents.owned} />
          <Documents heading="Shared with me" documents={session.documents.shared} />
        </>
      )}
    </main>
  );
}

function Documents({ heading, documents }: { heading: string; documents: DocumentSummary[] }) {
  return (
    <section>
      <h2>{heading}</h2>
      {documents.length === 0 ? (
        <p>None</p>
      ) : (
        <ul>
          {documents.map((d) => (
            <li key={d.id}>
              {d.title} (owner: {d.owner.displayName}, version {d.version})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
