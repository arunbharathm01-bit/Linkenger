import { AlertTriangle, MessageSquare, Radio, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button.jsx';
import StatCard from '../../components/common/StatCard.jsx';
import { useOnlineUsers } from '../../hooks/useOnlineUsers';
import { isUserOnline } from '../../lib/presence';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { watchRooms } from '../../services/roomService';
import { watchUsers } from '../../services/userService';

export default function AdminDashboard() {
  const { data: online } = useOnlineUsers();
  const { data: rooms } = useRealtimeSubscription((setData) => watchRooms(setData), []);
  const { data: users } = useRealtimeSubscription((setData) => watchUsers(setData), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-white">Admin Dashboard</h1><p className="text-slate-400">Realtime operations and moderation overview.</p></div>
        <div className="flex gap-2"><Link to="/app/admin/users"><Button>User Management</Button></Link><Link to="/app/admin/reports"><Button variant="secondary">Reports</Button></Link></div>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Total Users" value={users.length} icon={Users} />
        <StatCard label="Online Users" value={online.filter((item) => isUserOnline(item)).length} icon={Radio} />
        <StatCard label="Messages Today" value="Live" icon={MessageSquare} />
        <StatCard label="Rooms" value={rooms.length} icon={AlertTriangle} />
      </div>
    </div>
  );
}
