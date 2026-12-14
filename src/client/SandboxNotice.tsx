import { TriangleAlert } from 'lucide-react';

/** Shown before sign-in and permanently in the sidebar. */
export function SandboxNotice() {
  return (
    <p className="sandbox-notice">
      <TriangleAlert aria-hidden="true" />
      <span>
        <strong>Shared demo.</strong> Anyone can read and change these documents. Do not enter private
        information.
      </span>
    </p>
  );
}
