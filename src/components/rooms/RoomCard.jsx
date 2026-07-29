import { Lock, Pin, Settings2, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../common/Button.jsx';
import { MAIN_ROOM_ID } from '../../services/roomService';

export default function RoomCard({ room, onJoin, onLeave, joined, isAdmin, onPin, onDelete }) {
  const isMainRoom = room.id === MAIN_ROOM_ID;
  return (
    <article className="surface overflow-hidden rounded-2xl">
      <div className="h-28 bg-gradient-to-r from-brand-500/35 to-teal-400/20" style={room.bannerURL ? { backgroundImage: `url(${room.bannerURL})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-bold text-white">{room.name} {room.isPinned || isMainRoom ? <Pin size={16} className="text-brand-400" /> : null}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-slate-400">{room.description}</p>
          </div>
          {room.visibility === 'private' ? <Lock size={16} className="text-amber-300" /> : null}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-sm text-slate-400"><Users size={15} /> {room.members?.length || 0}</span>
          <div className="flex gap-2">
            <Link to={`/app/chat/${room.id}`}><Button variant="secondary">Open</Button></Link>
            {!isMainRoom ? <Button variant={joined ? 'ghost' : 'primary'} onClick={() => joined ? onLeave(room) : onJoin(room)}>{joined ? 'Leave' : 'Join'}</Button> : null}
          </div>
        </div>
        {isAdmin ? <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <Link to={`/app/rooms/${room.id}/settings`}><Button variant="ghost" className="px-3" icon={Settings2}>Edit</Button></Link>
          <Button variant="ghost" className="px-3" icon={Pin} onClick={() => onPin(room)}>{room.isPinned ? 'Unpin' : 'Pin'}</Button>
          {!isMainRoom ? <Button variant="ghost" className="px-3 text-rose-300" icon={Trash2} onClick={() => onDelete(room)}>Delete</Button> : null}
        </div> : null}
      </div>
    </article>
  );
}
