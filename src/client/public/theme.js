// Runs before the first paint, so a saved theme never flashes the other one.
// Without a saved choice, styles.css follows the system. See theme.tsx.
try {
  const saved = localStorage.getItem('scribe-theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch {
  // Storage is blocked: follow the system.
}
