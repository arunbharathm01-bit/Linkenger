import { Eye, ShieldMinus, ShieldPlus, UserMinus, UserX, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '../../components/common/Avatar.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { notify } from '../../components/common/Toast';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { presenceStatus } from '../../lib/presence';
import { adminUpdateUser, watchUsers } from '../../services/userService';

export default function UserManagement() {
  const { data: users } = useRealtimeSubscription((setData) => watchUsers(setData, 200), []);

  async function patchUser(uid, updates, message) {
    await adminUpdateUser(uid, updates);
    notify.success(message);
  }

  return (
    <div className="glass overflow-hidden rounded-3xl">
      <div className="border-b border-line p-5">
        <h1 className="text-2xl font-bold text-white">User Management</h1>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-4">Avatar</th><th>Username</th><th>Email</th><th>Bio</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user.uid} className="text-slate-300">
                <td className="p-4"><Avatar src={user.photoURL} name={user.displayName} status={presenceStatus(user)} /></td>
                <td><input className="field max-w-40" defaultValue={user.username} onBlur={(event) => event.target.value !== user.username && patchUser(user.uid, { username: event.target.value }, 'Username updated.')} /></td>
                <td className="max-w-56 truncate">{user.email}</td>
                <td><input className="field max-w-56" defaultValue={user.bio} onBlur={(event) => event.target.value !== user.bio && patchUser(user.uid, { bio: event.target.value }, 'Bio updated.')} /></td>
                <td><Badge tone={user.role === 'admin' ? 'red' : user.role === 'moderator' ? 'amber' : 'blue'}>{user.role}</Badge></td>
                <td>{presenceStatus(user)}</td>
                <td>{user.createdAt?.toDate ? user.createdAt.toDate().toLocaleDateString() : 'new'}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    <Link to={`/app/profile/${user.uid}`}><Button variant="ghost" className="h-9 w-9 px-0"><Eye size={15} /></Button></Link>
                    <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => patchUser(user.uid, { isMuted: !user.isMuted }, user.isMuted ? 'User unmuted.' : 'User muted.')}>{user.isMuted ? <Volume2 size={15} /> : <VolumeX size={15} />}</Button>
                    <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => patchUser(user.uid, { isBanned: !user.isBanned }, user.isBanned ? 'User unbanned.' : 'User banned.')}>{user.isBanned ? <UserMinus size={15} /> : <UserX size={15} />}</Button>
                    <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => patchUser(user.uid, { role: user.role === 'moderator' ? 'user' : 'moderator' }, user.role === 'moderator' ? 'Demoted.' : 'Promoted.')}>{user.role === 'moderator' ? <ShieldMinus size={15} /> : <ShieldPlus size={15} />}</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
