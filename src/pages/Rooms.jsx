import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import RoomCard from '../components/rooms/RoomCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../hooks/useCollection';
import { joinRoom, leaveRoom, watchAccessibleRooms } from '../services/roomService';

export default function Rooms() {
  const { user } = useAuth();
  const { data: rooms } = useRealtimeSubscription((setData) => watchAccessibleRooms(user?.uid, setData), [user?.uid]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-white">Rooms</h1><p className="text-slate-400">Join public rooms or manage the private spaces you belong to.</p></div>
        <Link to="/app/rooms/new"><Button>Create Room</Button></Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((room) => (
          <RoomCard key={room.id} room={room} joined={room.members?.includes(user.uid)} onJoin={(item) => joinRoom(item.id, user.uid)} onLeave={(item) => leaveRoom(item.id, user.uid)} />
        ))}
      </div>
    </div>
  );
}
