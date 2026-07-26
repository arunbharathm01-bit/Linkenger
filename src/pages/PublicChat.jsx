import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, Search } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import SearchBar from '../components/common/SearchBar.jsx';
import { notify } from '../components/common/Toast';
import ChatInput from '../components/chat/ChatInput.jsx';
import MessageCard from '../components/chat/MessageCard.jsx';
import OnlineUsers from '../components/chat/OnlineUsers.jsx';
import ProfileModal from '../components/chat/ProfileModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useOnlineUsers } from '../hooks/useOnlineUsers';
import { deleteMessage, editMessage, reactToMessage, sendMessage, setTyping, watchMessageReactions, watchRoomMessages } from '../services/chatService';
import { createRoom, watchPublicRooms, watchRoom } from '../services/roomService';

export default function PublicChat() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [messages, setMessages] = useState([]);
  const [reactions, setReactions] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [profileUser, setProfileUser] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const bottomRef = useRef(null);
  const { data: onlineUsers } = useOnlineUsers();

  useEffect(() => watchPublicRooms(setRooms), []);

  useEffect(() => {
    async function bootstrap() {
      if (roomId) return;
      if (rooms[0]?.id) {
        navigate(`/app/chat/${rooms[0].id}`, { replace: true });
        return;
      }
      if (!rooms.length && user?.uid) {
        const created = await createRoom({
          owner: user,
          name: 'Lobby',
          description: 'The default public room for everyone.',
          visibility: 'public',
        });
        navigate(`/app/chat/${created.id}`, { replace: true });
      }
    }
    bootstrap();
  }, [roomId, rooms, user, navigate]);

  useEffect(() => watchRoom(roomId, setRoom), [roomId]);
  useEffect(() => watchRoomMessages(roomId, setMessages), [roomId]);

  useEffect(() => {
    if (!messages.length) {
      setReactions({});
      return undefined;
    }
    const reactionState = {};
    const unsubscribers = messages.map((message) => watchMessageReactions(message.id, (next) => {
      reactionState[message.id] = next;
      setReactions({ ...reactionState });
    }));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filtered = useMemo(() => {
    const messageItems = messages.map((message) => ({ ...message, reactions: reactions[message.id] || {} }));
    if (!search) return messageItems;
    return messageItems.filter((message) => message.text?.toLowerCase().includes(search.toLowerCase()));
  }, [messages, reactions, search]);

  const typingUsers = Object.values(room?.typing || {}).filter((item) => item && item.uid !== user?.uid && Date.now() - item.at < 4000);

  async function handleSend(text, attachments) {
    if (!roomId || !user?.uid) {
      notify.error('Room is still loading. Try again in a moment.');
      return;
    }
    try {
      await sendMessage({ roomId, author: user, text, attachments, replyTo });
    } catch (error) {
      notify.error(error.message || 'Failed to send message.');
      throw error;
    }
  }

  async function handleDelete(message) {
    await deleteMessage(message.id);
    notify.success('Message deleted.');
  }

  async function handleReact(message, emoji) {
    await reactToMessage(roomId, message.id, emoji, user.uid, message.reactions?.[emoji]?.includes(user.uid));
  }

  return (
    <div className="glass flex h-[calc(100dvh-112px)] min-h-[620px] overflow-hidden rounded-3xl">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-slate-950/35 p-4 lg:block">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-white">Rooms</h2>
          <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => setSearchOpen(true)}><Search size={16} /></Button>
        </div>
        <div className="space-y-1">
          {rooms.map((item) => (
            <button key={item.id} onClick={() => navigate(`/app/chat/${item.id}`)} className={`w-full rounded-xl px-3 py-2 text-left text-sm transition ${item.id === roomId ? 'bg-brand-500/15 text-brand-400' : 'text-slate-300 hover:bg-white/7'}`}>
              # {item.name}
            </button>
          ))}
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-line p-4">
          <h1 className="font-bold text-white"># {room?.name || 'Loading room'}</h1>
          <p className="text-sm text-slate-400">{room?.description}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {room?.pinnedMessages?.length ? <div className="mb-3 rounded-xl bg-brand-500/10 px-3 py-2 text-sm text-brand-300">Pinned messages available in room settings.</div> : null}
          {!filtered.length ? (
            <div className="grid h-full min-h-[240px] place-items-center text-center">
              <div>
                <p className="text-lg font-semibold text-white">No messages yet</p>
                <p className="mt-1 text-sm text-slate-400">Be the first to say hello in #{room?.name || 'this room'}.</p>
              </div>
            </div>
          ) : null}
          {filtered.map((message, index) => {
            const currentDate = message.createdAt?.toDate?.().toDateString();
            const previousDate = filtered[index - 1]?.createdAt?.toDate?.().toDateString();
            return (
              <div key={message.id}>
                {currentDate && currentDate !== previousDate ? <div className="my-4 text-center text-xs text-slate-500">{currentDate}</div> : null}
                <MessageCard message={message} currentUser={user} onReply={setReplyTo} onEdit={setEditing} onDelete={handleDelete} onReact={handleReact} />
              </div>
            );
          })}
          {typingUsers.length ? <div className="px-3 py-2 text-sm text-slate-400">{typingUsers.map((item) => item.username).join(', ')} typing...</div> : null}
          <div ref={bottomRef} />
        </div>
        <div className="relative">
          <Button variant="secondary" className="absolute -top-14 right-4 h-10 w-10 rounded-full px-0" onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}><ArrowDown size={17} /></Button>
          <ChatInput
            roomId={roomId}
            user={user}
            disabled={user?.isMuted}
            replyTo={replyTo}
            editing={editing}
            onCancelReply={() => { setReplyTo(null); setEditing(null); }}
            onSend={handleSend}
            onEdit={async (id, text) => { await editMessage(id, text); setEditing(null); }}
            onTyping={(typing) => setTyping(roomId, user?.uid, user, typing)}
          />
        </div>
      </section>
      <OnlineUsers users={onlineUsers} onSelect={setProfileUser} />
      <ProfileModal open={Boolean(profileUser)} user={profileUser} onClose={() => setProfileUser(null)} />
      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search Messages">
        <SearchBar value={search} onChange={setSearch} placeholder="Search this room" />
      </Modal>
    </div>
  );
}
