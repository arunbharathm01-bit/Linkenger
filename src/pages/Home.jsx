import { Link } from 'react-router-dom';
import { Bell, MessageCircle, Shield, Users } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import StatCard from '../components/common/StatCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { isUserOnline } from '../lib/presence';
import { useOnlineUsers } from '../hooks/useOnlineUsers';

export default function Home() {
  const { user } = useAuth();
  const { data: online } = useOnlineUsers();
  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-6">
        <p className="text-sm text-brand-400">Welcome, {user?.username || user?.displayName}</p>
        <h1 className="mt-2 text-3xl font-black text-white">Jump into a room or catch up with friends.</h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/app/chat/main"><Button icon={MessageCircle}>Open Main Room</Button></Link>
          <Link to="/app/rooms"><Button variant="secondary">Browse rooms</Button></Link>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Online users" value={online.filter((item) => isUserOnline(item)).length} icon={Users} />
        <StatCard label="Friends" value={user?.friends?.length || 0} icon={Users} />
        <StatCard label="Notifications" value="Live" icon={Bell} />
        <StatCard label="Role" value={user?.role || 'user'} icon={Shield} />
      </div>
    </div>
  );
}
