import { Volume2 } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import UserCard from '../../components/users/UserCard.jsx';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { adminUpdateUser, watchUsers } from '../../services/userService';

export default function MutedUsers() {
  const { data: users } = useRealtimeSubscription((setData) => watchUsers(setData, 200), []);
  const muted = users.filter((user) => user.isMuted);
  return (
    <div className="glass rounded-3xl p-5">
      <h1 className="text-2xl font-bold text-white">Muted Users</h1>
      <div className="mt-5 grid gap-3">
        {muted.map((user) => <UserCard key={user.uid} user={user} actionLabel="Unmute" onAction={() => adminUpdateUser(user.uid, { isMuted: false })} />)}
        {!muted.length ? <div className="surface rounded-2xl p-6 text-center text-slate-400"><Volume2 className="mx-auto mb-2" /> No muted users.</div> : null}
      </div>
      <Button className="mt-5" variant="secondary">Refresh</Button>
    </div>
  );
}
