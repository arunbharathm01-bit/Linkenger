import { Bell, Trash2 } from 'lucide-react';
import Avatar from '../common/Avatar.jsx';

function relativeTime(value) {
  const date = value?.toDate?.() || (value ? new Date(value) : null);
  if (!date || Number.isNaN(date.getTime())) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

function actorName(item, requests) {
  const request = requests.find((entry) => entry.id === item.entityId);
  if (request?.fromName) return request.fromName;
  if (item.type === 'friend-request') return item.body?.split(' wants to connect.')[0] || 'Someone';
  return item.title || 'System';
}

export default function NotificationsPopover({ open, notifications = [], requests = [], onNavigate, onClear }) {
  if (!open) return null;

  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-1rem))] rounded-xl border border-[#262626] bg-[#1c1c1c] p-2 shadow-2xl max-sm:fixed max-sm:left-1/2 max-sm:right-auto max-sm:top-[56px] max-sm:-translate-x-1/2" role="dialog" aria-label="Notifications">
      <div className="flex items-center gap-2 border-b border-[#262626] px-2 pb-2">
        <Bell size={16} className="text-[#29b6f6]" />
        <span className="flex-1 text-sm font-bold text-white">Notifications</span>
        <button type="button" onClick={onClear} disabled={!notifications.length} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] transition hover:bg-white/5 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Clear all notifications" title="Clear all"><Trash2 size={15} /></button>
      </div>
      <div className="max-h-96 overflow-y-auto py-1">
        {notifications.map((item) => {
          const request = requests.find((entry) => entry.id === item.entityId);
          const name = actorName(item, requests);
          const action = item.type === 'friend-request' ? 'sent you a friend request.' : item.body || item.title;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item)}
              className={`flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition hover:bg-white/5 ${item.read ? '' : 'bg-white/[0.035]'}`}
            >
              <Avatar src={request?.fromPhoto} name={name} size="sm" status="online" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-5 text-[#b8b8b8]"><span className="font-bold text-white">{name}</span> {action}</span>
                <span className="mt-0.5 block text-[10px] text-[#8e8e8e]">{relativeTime(item.createdAt)}</span>
              </span>
            </button>
          );
        })}
        {!notifications.length ? <p className="px-3 py-7 text-center text-sm text-[#8e8e8e]">No notifications yet.</p> : null}
      </div>
    </div>
  );
}
