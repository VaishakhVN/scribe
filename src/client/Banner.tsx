import { CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  tone: 'error' | 'info';
  children: ReactNode;
  actions?: ReactNode;
}

/** A message above the document. Errors interrupt screen readers; information does not. */
export function Banner({ tone, children, actions }: Props) {
  return (
    <div className={`banner ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {tone === 'error' ? <CircleAlert aria-hidden="true" /> : <Info aria-hidden="true" />}
      <div className="banner-text">{children}</div>
      {actions && <div className="banner-actions">{actions}</div>}
    </div>
  );
}
