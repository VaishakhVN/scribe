import { useEffect, useState } from 'react';
import type { Collaborator, DocumentDetail, ShareRole, User } from '../shared/types';
import { api, errorMessage } from './api';
import { Avatar } from './Avatar';
import { Modal } from './Modal';

interface Props {
  document: DocumentDetail;
  users: User[];
  hasUnsavedChanges: boolean;
  onClose: () => void;
}

export function ShareDialog({ document, users, hasUnsavedChanges, onClose }: Props) {
  const [sharedWith, setSharedWith] = useState<Collaborator[]>();
  /** Roles picked for people who do not have access yet. */
  const [choices, setChoices] = useState<Record<string, ShareRole>>({});
  const [announcement, setAnnouncement] = useState('');
  const [busyUserId, setBusyUserId] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    api.listShares(document.id).then(
      (res) => active && setSharedWith(res.sharedWith),
      (err: unknown) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [document.id]);

  /** Sets someone's role, or removes their access when there is no role. */
  async function changeAccess(user: User, role?: ShareRole) {
    if (busyUserId) return;
    setBusyUserId(user.id);
    setError(undefined);
    setAnnouncement('');
    try {
      const res = role
        ? await api.share(document.id, user.username, role)
        : await api.revokeShare(document.id, user.id);
      setSharedWith(res.sharedWith);
      setAnnouncement(
        role === 'editor'
          ? `${user.displayName} can now edit.`
          : role === 'viewer'
            ? `${user.displayName} can now view, but not edit.`
            : `${user.displayName} no longer has access.`,
      );
      if (!role) setChoices((all) => ({ ...all, [user.id]: 'viewer' }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyUserId(undefined);
    }
  }

  return (
    <Modal title={`Share “${document.title}”`} onClose={onClose}>
      <p>
        Viewers can only read. Editors can also change the content. Only you can rename the document
        or change who has access.
      </p>
      {hasUnsavedChanges && (
        <p className="hint">You have unsaved changes. Other people see the last saved version.</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!sharedWith && !error && <p role="status">Loading people…</p>}
      {sharedWith && (
        <ul className="people">
          <li>
            <Avatar user={document.owner} />
            <span className="person">
              <strong>{document.owner.displayName} (you)</strong>
              <small>Owner</small>
            </span>
          </li>
          {users
            .filter((user) => user.id !== document.owner.id)
            .map((user) => {
              const role = sharedWith.find((u) => u.id === user.id)?.role;
              const choice = role ?? choices[user.id] ?? 'viewer';
              return (
                <li key={user.id}>
                  <Avatar user={user} />
                  <span className="person">
                    <strong>{user.displayName}</strong>
                    <small>{role ? (role === 'editor' ? 'Can edit' : 'Can view') : 'No access'}</small>
                  </span>
                  <select
                    aria-label={`Role for ${user.displayName}`}
                    value={choice}
                    onChange={(event) => {
                      const picked = event.target.value as ShareRole;
                      if (role) void changeAccess(user, picked);
                      else setChoices((all) => ({ ...all, [user.id]: picked }));
                    }}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                  <button
                    className={role ? 'button danger' : 'button'}
                    // Not `disabled`, which would drop keyboard focus out of the dialog.
                    aria-disabled={busyUserId !== undefined}
                    aria-label={`${role ? 'Remove access for' : 'Give access to'} ${user.displayName}`}
                    onClick={() => void changeAccess(user, role ? undefined : choice)}
                  >
                    {role ? 'Remove access' : 'Give access'}
                  </button>
                </li>
              );
            })}
        </ul>
      )}
      <p className="hint share-status" role="status">
        {announcement}
      </p>
      <div className="modal-actions">
        <button className="button primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
