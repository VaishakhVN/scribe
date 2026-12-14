/** Shown before sign-in and permanently in the sidebar. */
export function SandboxNotice() {
  return (
    <p className="sandbox-notice">
      <strong>This is a shared demo.</strong> Anyone can use it as Alice, Bob or Charlie and read or
      change these documents. Do not enter private information.
    </p>
  );
}
