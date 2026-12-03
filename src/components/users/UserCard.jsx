import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Button from '../common/Button.jsx';
import { presenceStatus } from '../../lib/presence';

export default function UserCard({ user, actionLabel, onAction, secondaryActionLabel, onSecondaryAction }) {
  return (
    <div className="surface flex items-center gap-3 rounded-2xl p-3">
      <Avatar src={user.photoURL} name={user.displayName} status={presenceStatus(user)} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-white">{user.displayName}</p>
        <p className="truncate text-sm text-slate-400">@{user.username}</p>
      </div>
      <Badge tone={user.role === 'admin' ? 'red' : 'blue'}>{user.role}</Badge>
      {actionLabel || secondaryActionLabel ? <div className="flex shrink-0 gap-2">
        {actionLabel ? <Button variant="secondary" onClick={() => onAction(user)}>{actionLabel}</Button> : null}
        {secondaryActionLabel ? <Button variant="ghost" onClick={() => onSecondaryAction(user)}>{secondaryActionLabel}</Button> : null}
      </div> : null}
    </div>
  );
}
