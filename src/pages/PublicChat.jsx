import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlignJustify, ArrowDown } from 'lucide-react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import ChatInput from '../components/chat/ChatInput.jsx';
import MessageCard from '../components/chat/MessageCard.jsx';
import MusicPlayer from '../components/chat/MusicPlayer.jsx';
import OnlineUsers from '../components/chat/OnlineUsers.jsx';
import ProfileModal from '../components/chat/ProfileModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useOnlineUsers } from '../hooks/useOnlineUsers';
import { useOptimisticMessages } from '../hooks/useOptimisticMessages';
import { createOptimisticMessage, markSeen, messageWriteError, sendMessage, setTyping, watchRoomMessages } from '../services/chatService';
import { MAIN_ROOM_ID, watchRoom } from '../services/roomService';
import { watchIgnoredUsers } from '../services/userService';

export default function PublicChat() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { openDirectMessage, dmActive } = useOutletContext();
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [profileUser, setProfileUser] = useState(null);
  const [ignoredUserIds, setIgnoredUserIds] = useState([]);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [messageError, setMessageError] = useState('');
  const bottomRef = useRef(null);
  const markedSeenRef = useRef(new Set());
  const { data: onlineUsers } = useOnlineUsers();
  const subscribeToMessages = useCallback((callback) => watchRoomMessages(roomId, callback, 100, (error) => {
    console.error('Unable to load room messages.', error);
    setMessageError(messageWriteError(error));
  }), [roomId]);
  const { messages, addOptimisticMessage, rejectOptimisticMessage } = useOptimisticMessages(roomId, subscribeToMessages);

  useEffect(() => {
    if (!roomId) navigate(`/app/chat/${MAIN_ROOM_ID}`, { replace: true });
  }, [roomId, navigate]);

  useEffect(() => watchRoom(roomId, setRoom), [roomId]);

  useEffect(() => watchIgnoredUsers(user?.uid, setIgnoredUserIds, (error) => {
    console.error('Unable to load ignored users.', error);
  }), [user?.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    markedSeenRef.current.clear();
  }, [roomId]);

  useEffect(() => {
    if (!user?.uid) return;
    messages
      .filter((message) => !message.isOptimistic && (message.uid || message.authorId) !== user.uid && !message.seenBy?.includes(user.uid))
      .forEach((message) => {
        if (markedSeenRef.current.has(message.id)) return;
        markedSeenRef.current.add(message.id);
        markSeen(roomId, message.id, user.uid).catch((error) => {
          markedSeenRef.current.delete(message.id);
          console.error('Unable to mark message as seen.', error);
        });
      });
  }, [messages, roomId, user?.uid]);

  const filtered = useMemo(() => {
    return messages.filter((message) => !ignoredUserIds.includes(message.uid || message.authorId));
  }, [messages, ignoredUserIds]);

  const typingUsers = Object.values(room?.typing || {}).filter((item) => item && item.uid !== user?.uid && Date.now() - item.at < 4000);

  async function handleSend(text, attachments) {
    if (!roomId || !user?.uid) throw new Error('Room is still loading. Try again in a moment.');
    const optimisticMessage = createOptimisticMessage({ roomId, author: user, text, attachments, replyTo });
    addOptimisticMessage(optimisticMessage);
    try {
      await sendMessage({
        roomId,
        author: user,
        text,
        attachments,
        replyTo,
        clientMessageId: optimisticMessage.clientMessageId,
      });
      setMessageError('');
    } catch (error) {
      rejectOptimisticMessage(optimisticMessage);
      console.error('Message submission failed.', error);
      throw error;
    }
  }

  return (
    <div className="relative flex h-[calc(100dvh-52px)] min-h-[540px] overflow-hidden bg-[#141414]">
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#262626] px-4 text-xs text-[#8e8e8e]">
          <span><span className="font-semibold text-[#dedede]">#Lobby</span> · {room?.name || 'Main room'}</span>
        </div>
        <div className="flex-1 overflow-y-auto pb-2">
          {messageError ? <div className="mx-3 mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{messageError}</div> : null}
          {room?.pinnedMessages?.length ? <div className="mx-3 mt-3 rounded-lg border border-[#29b6f6]/20 bg-[#29b6f6]/10 px-3 py-2 text-sm text-[#9bdcff]">Pinned messages available in room settings.</div> : null}
          {!filtered.length ? (
            <div className="grid h-full min-h-[240px] place-items-center px-6 text-center">
              <div>
                <p className="text-lg font-semibold text-[#f0f0f0]">No messages yet</p>
                <p className="mt-1 text-sm text-[#8e8e8e]">Be the first to say hello in #Lobby.</p>
              </div>
            </div>
          ) : null}
          {filtered.map((message, index) => {
            const currentDate = message.createdAt?.toDate?.().toDateString();
            const previousDate = filtered[index - 1]?.createdAt?.toDate?.().toDateString();
            return <div key={message.id}>{currentDate && currentDate !== previousDate ? <div className="my-3 text-center text-[11px] text-[#8e8e8e]">{currentDate}</div> : null}<MessageCard message={message} onReply={setReplyTo} onProfile={setProfileUser} /></div>;
          })}
          {typingUsers.length ? <div className="px-4 py-2 text-xs text-[#8e8e8e]">{typingUsers.map((item) => item.username).join(', ')} typing...</div> : null}
          <div ref={bottomRef} />
        </div>
        <div className="relative">
          <button type="button" className="absolute -top-12 right-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-[#262626] bg-[#222222] text-[#8e8e8e] shadow-lg transition hover:text-[#29b6f6]" onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })} aria-label="Jump to latest message"><ArrowDown size={16} /></button>
          <ChatInput
            roomId={roomId}
            user={user}
            active={!dmActive}
            disabledPlaceholder={dmActive ? 'Private chat is open — close or minimize it to chat here' : undefined}
            disabled={Boolean(user?.isMuted) || !user?.uid || !room?.members?.includes(user?.uid) || dmActive}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onSend={handleSend}
            onTyping={(typing) => setTyping(roomId, user?.uid, user, typing).catch((error) => console.error('Unable to update typing state.', error))}
          />
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#262626] bg-[#181818] px-3 py-1.5">
            <MusicPlayer />
            <button type="button" onClick={() => setOnlineOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-[#262626] bg-[#222222] px-2.5 py-1.5 text-xs font-semibold text-[#29b6f6] transition hover:border-[#29b6f6] hover:bg-[#29b6f6] hover:text-[#141414]" aria-label="Open online users"><AlignJustify size={16} /> Menu</button>
          </div>
        </div>
      </section>
      <OnlineUsers open={onlineOpen} onClose={() => setOnlineOpen(false)} users={onlineUsers} currentUser={user} onSelect={setProfileUser} />
      <ProfileModal open={Boolean(profileUser)} user={profileUser} onClose={() => setProfileUser(null)} onOpenPrivate={openDirectMessage} />
    </div>
  );
}
