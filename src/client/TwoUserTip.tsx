/** Tabs share one session, so a second user needs a separate browser session. */
export function TwoUserTip() {
  return (
    <p className="hint">
      <strong>Tip:</strong> to use two people at once, open one of them in a private window.
    </p>
  );
}
