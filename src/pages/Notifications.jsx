import Button from '../components/common/Button.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../hooks/useCollection';
import { markNotificationRead, watchNotifications } from '../services/notificationService';

export default function Notifications() {
  const { user } = useAuth();
  const { data: notifications } = useRealtimeSubscription((setData) => watchNotifications(user.uid, setData), [user.uid]);
  return (
    <div className="glass rounded-3xl p-5">
      <h1 className="text-2xl font-bold text-white">Notifications</h1>
      <div className="mt-5 space-y-3">
        {notifications.map((item) => (
          <div key={item.id} className={`surface flex items-center justify-between gap-3 rounded-2xl p-4 ${item.read ? 'opacity-70' : ''}`}>
            <div><p className="font-semibold text-white">{item.title}</p><p className="text-sm text-slate-400">{item.body}</p><p className="text-xs text-brand-400">{item.type}</p></div>
            {!item.read ? <Button variant="secondary" onClick={() => markNotificationRead(item.id)}>Mark read</Button> : null}
          </div>
        ))}
        {!notifications.length ? <p className="text-slate-400">No notifications yet.</p> : null}
      </div>
    </div>
  );
}
