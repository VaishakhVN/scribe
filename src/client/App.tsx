import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from '../shared/types';
import {
  api,
  errorMessage,
  hasCode,
  setActingUser,
  setSessionLostHandler,
} from './api';
import { Avatar } from './Avatar';
import { Brand } from './Brand';
import { SandboxNotice } from './SandboxNotice';
import { ThemeToggle } from './theme';
import { TwoUserTip } from './TwoUserTip';
import { Workspace } from './Workspace';

/** Loads the demo users and the current session, then shows sign-in or the workspace. */
export function App() {
  const [users, setUsers] = useState<User[]>();
  const [user, setUser] = useState<User>();
  const [error, setError] = useState<string>();
  const [sessionLost, setSessionLost] = useState<string>();

  async function start() {
    setError(undefined);
    try {
      const [demo, session] = await Promise.all([
        api.demoUsers(),
        api.currentUser().catch((err: unknown) => {
          if (hasCode(err, 'UNAUTHENTICATED')) return undefined;
          throw err;
        }),
      ]);
      setActingUser(session?.user.id);
      setUser(session?.user);
      setUsers(demo.users);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    setSessionLostHandler(setSessionLost);
    void start();
  }, []);

  /** Throws on failure, leaving the current user in place. */
  async function signIn(username: string) {
    const result = await api.signIn(username);
    setActingUser(result.user.id);
    // Must happen before the new workspace mounts and reads the address bar.
    if (user && user.id !== result.user.id) window.history.replaceState(null, '', '/');
    setSessionLost(undefined);
    setUser(result.user);
  }

  if (!users) {
    return (
      <main className="centered">
        <Brand />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="button primary" onClick={() => void start()}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Loading…</p>
        )}
      </main>
    );
  }

  if (!user) {
    return (
      <main className="sign-in">
        <div className="brand-row">
          <Brand />
          <ThemeToggle />
        </div>
        <h1>Choose a demo user</h1>
        <p>
          Each has their own documents, so you can try sharing between them. There are no passwords:
          this is a demonstration, not real authentication.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="user-choices">
          {users.map((u) => (
            <button
              key={u.id}
              onClick={() => signIn(u.username).catch((err: unknown) => setError(errorMessage(err)))}
            >
              <Avatar user={u} />
              {u.displayName}
              <ArrowRight aria-hidden="true" />
            </button>
          ))}
        </div>
        <SandboxNotice />
        <TwoUserTip />
      </main>
    );
  }

  // The key gives each user a fresh workspace, so nothing carries over between them.
  return (
    <Workspace key={user.id} user={user} users={users} sessionLost={sessionLost} signIn={signIn} />
  );
}
