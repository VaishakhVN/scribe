import { Eye, FileText, Users } from 'lucide-react';
import type { DocumentRole } from '../shared/types';

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const yearFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** "Today, 9:14 PM", "Yesterday, 4:03 PM", "Dec 10, 1:20 PM" or, in other years, "Dec 10, 2025". */
export function formatDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return `Today, ${timeFormat.format(date)}`;
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${timeFormat.format(date)}`;
  }
  if (date.getFullYear() !== now.getFullYear()) return yearFormat.format(date);
  return `${dayFormat.format(date)}, ${timeFormat.format(date)}`;
}

/** Shows at a glance whether a document is yours, shared for editing, or view only. */
export function DocumentIcon({ role }: { role: DocumentRole }) {
  const Icon = role === 'owner' ? FileText : role === 'editor' ? Users : Eye;
  return <Icon className="document-icon" aria-hidden="true" />;
}
