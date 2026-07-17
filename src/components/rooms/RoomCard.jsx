import { Lock, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../common/Button.jsx';

export default function RoomCard({ room, onJoin, onLeave, joined }) {
  return (
    <article className="surface overflow-hidden rounded-2xl">
      <div className="h-28 bg-gradient-to-r from-brand-500/35 to-teal-400/20" style={room.bannerURL ? { backgroundImage: `url(${room.bannerURL})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-white">{room.name}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-slate-400">{room.description}</p>
          </div>
          {room.visibility === 'private' ? <Lock size={16} className="text-amber-300" /> : null}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-sm text-slate-400"><Users size={15} /> {room.members?.length || 0}</span>
          <div className="flex gap-2">
            <Link to={`/app/chat/${room.id}`}><Button variant="secondary">Open</Button></Link>
            <Button variant={joined ? 'ghost' : 'primary'} onClick={() => joined ? onLeave(room) : onJoin(room)}>{joined ? 'Leave' : 'Join'}</Button>
          </div>
        </div>
      </div>
    </article>
  );
}
