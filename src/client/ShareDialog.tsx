import { useEffect, useState } from 'react';
import type { DocumentDetail, User } from '../shared/types';
import { api, errorMessage } from './api';
import { Modal } from './Modal';

interface Props {
  document: DocumentDetail;
  users: User[];
  hasUnsavedChanges: boolean;
  onClose: () => void;
}

export function ShareDialog({ document, users, hasUnsavedChanges, onClose }: Props) {
  const [sharedWith, setSharedWith] = useState<User[]>();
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

  async function toggle(user: User, hasAccess: boolean) {
    setBusyUserId(user.id);
    setError(undefined);
    try {
      const res = hasAccess
        ? await api.revokeShare(document.id, user.id)
        : await api.share(document.id, user.username);
      setSharedWith(res.sharedWith);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyUserId(undefined);
    }
  }

  return (
    <Modal title={`Share “${document.title}”`} onClose={onClose}>
      <p>
        People with access can read and edit the content. Only you can rename the document or change
        who has access.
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
          {users
            .filter((user) => user.id !== document.owner.id)
            .map((user) => {
              const hasAccess = sharedWith.some((u) => u.id === user.id);
              return (
                <li key={user.id}>
                  <span>
                    <strong>{user.displayName}</strong>
                    <small>{hasAccess ? 'Can edit' : 'No access'}</small>
                  </span>
                  <button
                    className={hasAccess ? 'button danger' : 'button'}
                    disabled={busyUserId !== undefined}
                    aria-label={`${hasAccess ? 'Remove access for' : 'Give access to'} ${user.displayName}`}
                    onClick={() => void toggle(user, hasAccess)}
                  >
                    {hasAccess ? 'Remove access' : 'Give access'}
                  </button>
                </li>
              );
            })}
        </ul>
      )}
      <div className="modal-actions">
        <button className="button primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
