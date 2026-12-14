import { Eye, FileText, Users } from 'lucide-react';
import type { DocumentRole } from '../shared/types';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** Shows at a glance whether a document is yours, shared for editing, or view only. */
export function DocumentIcon({ role }: { role: DocumentRole }) {
  const Icon = role === 'owner' ? FileText : role === 'editor' ? Users : Eye;
  return <Icon className="document-icon" aria-hidden="true" />;
}
