import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { canManageRooms } from '../../lib/roles';
import { createRoom, watchAccessibleRooms } from '../../services/roomService';
import { notify } from '../common/Toast';
import Modal from '../common/Modal.jsx';
import SideDrawer from '../common/SideDrawer.jsx';

export default function RoomListDrawer({ open, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: rooms = [] } = useRealtimeSubscription((setData) => watchAccessibleRooms(user?.uid, setData), [user?.uid]);
  const [term, setTerm] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const visibleRooms = useMemo(() => rooms.filter((room) => `${room.name} ${room.description}`.toLowerCase().includes(term.toLowerCase())), [rooms, term]);

  async function submit(event) {
    event.preventDefault();
    if (!user || !name.trim() || description.trim().length < 8) return;
    try {
      setSubmitting(true);
      const room = await createRoom({ owner: user, name: name.trim(), description: description.trim() });
      setCreateOpen(false);
      setName('');
      setDescription('');
      onClose();
      navigate(`/app/chat/${room.id}`);
    } catch (error) {
      console.error('Unable to create room.', error);
      notify.error(error.message || 'Unable to create room.');
    } finally {
      setSubmitting(false);
    }
  }

  return <><SideDrawer open={open} title="Room list" onClose={onClose} actions={canManageRooms(user) ? <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#29b6f6] px-2.5 text-xs font-bold text-[#141414]"><Plus size={15} />Create room</button> : null}><div className="border-b border-[#262626] p-3"><input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search rooms" className="h-10 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" /></div><div className="flex-1 overflow-y-auto p-3 space-y-2">{visibleRooms.map((room) => <button type="button" key={room.id} onClick={() => { onClose(); navigate(`/app/chat/${room.id}`); }} className="flex w-full gap-3 rounded-lg p-2 text-left transition hover:bg-white/5"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#222222] text-lg font-bold text-[#29b6f6]">{room.bannerURL ? <img src={room.bannerURL} alt="" className="h-full w-full object-cover" /> : room.name?.charAt(0)?.toUpperCase()}</div><span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-sm font-bold text-white">{room.name}</span>{room.visibility === 'private' ? <span className="rounded bg-[#222222] px-1.5 py-0.5 text-[10px] text-[#8e8e8e]">Private</span> : <span className="rounded bg-[#29b6f6]/10 px-1.5 py-0.5 text-[10px] text-[#29b6f6]">Public</span>}</span><span className="mt-1 line-clamp-2 block text-xs leading-4 text-[#8e8e8e]">{room.description}</span></span><span className="self-center text-xs text-[#8e8e8e]">{room.members?.length || 0}</span></button>)}{!visibleRooms.length ? <p className="py-10 text-center text-sm text-[#8e8e8e]">No rooms match your search.</p> : null}</div></SideDrawer><Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create room"><form onSubmit={submit} className="space-y-3"><input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={60} placeholder="Room title" className="h-10 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none focus:border-[#29b6f6]" /><textarea value={description} onChange={(event) => setDescription(event.target.value)} minLength={8} maxLength={500} placeholder="Room description" className="min-h-28 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-sm text-white outline-none focus:border-[#29b6f6]" /><button type="submit" disabled={submitting || !name.trim() || description.trim().length < 8} className="w-full rounded-lg bg-[#29b6f6] py-2.5 text-sm font-bold text-[#141414] disabled:opacity-50">{submitting ? 'Creating…' : 'Create room'}</button></form></Modal></>;
}
