import type { User } from '../shared/types';

/** One muted colour per person, the same everywhere they appear. Decorative: always next to a name. */
export function Avatar({ user }: { user: User }) {
  return (
    <span className="avatar" data-tone={user.username.charCodeAt(0) % 3} aria-hidden="true">
      {user.displayName[0]}
    </span>
  );
}
