import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import RoomCard from '../components/rooms/RoomCard.jsx';
import { notify } from '../components/common/Toast';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../hooks/useCollection';
import { deleteRoom, joinRoom, leaveRoom, setRoomPinned, watchAccessibleRooms } from '../services/roomService';

export default function Rooms() {
  const { user, isAdmin } = useAuth();
  const { data: rooms } = useRealtimeSubscription((setData) => watchAccessibleRooms(user?.uid, setData), [user?.uid]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-white">Rooms</h1><p className="text-slate-400">Join public rooms or manage the private spaces you belong to.</p></div>
        {isAdmin ? <Link to="/app/rooms/new"><Button>Create Room</Button></Link> : null}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            joined={room.members?.includes(user.uid)}
            isAdmin={isAdmin}
            onJoin={(item) => joinRoom(item.id, user.uid).catch((error) => notify.error(error.message))}
            onLeave={(item) => leaveRoom(item.id, user.uid).catch((error) => notify.error(error.message))}
            onPin={(item) => setRoomPinned(item.id, !item.isPinned).catch((error) => notify.error(error.message))}
            onDelete={(item) => deleteRoom(item.id).then(() => notify.success('Room deleted.')).catch((error) => notify.error(error.message))}
          />
        ))}
      </div>
    </div>
  );
}
