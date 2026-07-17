import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Button from '../common/Button.jsx';

export default function UserCard({ user, actionLabel, onAction }) {
  return (
    <div className="surface flex items-center gap-3 rounded-2xl p-3">
      <Avatar src={user.photoURL} name={user.displayName} status={user.status} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-white">{user.displayName}</p>
        <p className="truncate text-sm text-slate-400">@{user.username}</p>
      </div>
      <Badge tone={user.role === 'admin' ? 'red' : 'blue'}>{user.role}</Badge>
      {actionLabel ? <Button variant="secondary" onClick={() => onAction(user)}>{actionLabel}</Button> : null}
    </div>
  );
}
