import { useState } from 'react';
import { Modal } from './Modal';

interface Props {
  onSave: () => Promise<void>;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesDialog({ onSave, onDiscard, onCancel }: Props) {
  const [saving, setSaving] = useState(false);
  return (
    <Modal title="Save your changes first?" onClose={() => !saving && onCancel()}>
      <p>This document has changes that are not saved. If you leave now, they will be lost.</p>
      {/* The first button receives focus, so it must be the one that cannot lose work. */}
      <div className="modal-actions start">
        <button
          className="button primary"
          disabled={saving}
          onClick={() => {
            setSaving(true);
            void onSave();
          }}
        >
          {saving ? 'Saving…' : 'Save and continue'}
        </button>
        <button className="button" disabled={saving} onClick={onCancel}>
          Keep editing
        </button>
        <button className="button danger" disabled={saving} onClick={onDiscard}>
          Discard changes
        </button>
      </div>
    </Modal>
  );
}
