import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlignJustify, ArrowDown } from 'lucide-react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import Avatar from '../components/common/Avatar.jsx';
import ChatInput from '../components/chat/ChatInput.jsx';
import InlineDirectMessage from '../components/chat/InlineDirectMessage.jsx';
import MessageCard from '../components/chat/MessageCard.jsx';
import MusicPlayer from '../components/chat/MusicPlayer.jsx';
import OnlineUsers from '../components/chat/OnlineUsers.jsx';
import ProfileModal from '../components/chat/ProfileModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useOnlineUsers } from '../hooks/useOnlineUsers';
import { useOptimisticMessages } from '../hooks/useOptimisticMessages';
import { createOptimisticMessage, markSeen, messageWriteError, sendMessage, sendPrivateMessage, setTyping, watchRoomMessages } from '../services/chatService';
import { MAIN_ROOM_ID, watchRoom } from '../services/roomService';
import { watchIgnoredUsers } from '../services/userService';

export default function PublicChat() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const {
    openDirectMessage,
    directMessage,
    dmActive,
    dmMinimized,
    dmUnread,
    setDmMinimized,
    setDmUnread,
    closeDirectMessage,
  } = useOutletContext();
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [profileUser, setProfileUser] = useState(null);
  const [ignoredUserIds, setIgnoredUserIds] = useState([]);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [messageError, setMessageError] = useState('');
  const [scrolling, setScrolling] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const bottomRef = useRef(null);
  const scrollRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const nearBottomRef = useRef(true);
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
    if (!nearBottomRef.current) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    markedSeenRef.current.clear();
    nearBottomRef.current = true;
    setShowJump(false);
    setScrolling(false);
  }, [roomId]);

  useEffect(() => () => {
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
  }, []);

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

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    setScrolling(true);
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => setScrolling(false), 900);
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    nearBottomRef.current = distance < 80;
    setShowJump(distance > 80);
  }

  function jumpToLatest() {
    nearBottomRef.current = true;
    setShowJump(false);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleSend(text, attachments, audio = null) {
    if (!user?.uid) throw new Error('Your profile is still loading. Try again in a moment.');
    if (dmActive && directMessage?.chatId) {
      try {
        await sendPrivateMessage({
          chatId: directMessage.chatId,
          author: user,
          text,
          attachments,
          replyTo,
          audio,
        });
        setMessageError('');
        setReplyTo(null);
      } catch (error) {
        console.error('Private message submission failed.', error);
        throw error;
      }
      return;
    }
    if (!roomId) throw new Error('Room is still loading. Try again in a moment.');
    const optimisticMessage = createOptimisticMessage({ roomId, author: user, text, attachments, replyTo, audio });
    addOptimisticMessage(optimisticMessage);
    try {
      await sendMessage({
        roomId,
        author: user,
        text,
        attachments,
        replyTo,
        audio,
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
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className={`min-h-0 flex-1 overflow-y-auto pb-2 ${scrolling ? '' : 'scrollbar-idle'}`}
        >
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
        {directMessage ? (
          <InlineDirectMessage
            chatId={directMessage.chatId}
            contact={directMessage.contact}
            minimized={dmMinimized}
            onMinimize={() => setDmMinimized(true)}
            onUnreadChange={setDmUnread}
            onReply={setReplyTo}
            onClose={closeDirectMessage}
          />
        ) : null}
        <div className="relative">
          {showJump ? (
            <button type="button" className="absolute -top-12 right-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-[#262626] bg-[#222222] text-[#8e8e8e] shadow-lg transition hover:text-[#29b6f6]" onClick={jumpToLatest} aria-label="Jump to latest message"><ArrowDown size={16} /></button>
          ) : null}
          <ChatInput
            roomId={roomId}
            user={user}
            active
            placeholder={dmActive ? `Message ${directMessage?.contact?.username || directMessage?.contact?.displayName || 'privately'}` : undefined}
            disabled={Boolean(user?.isMuted) || !user?.uid || !room?.members?.includes(user?.uid)}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onSend={handleSend}
            onTyping={(typing) => {
              if (dmActive) return;
              setTyping(roomId, user?.uid, user, typing).catch((error) => console.error('Unable to update typing state.', error));
            }}
          />
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#262626] bg-[#181818] px-3 py-1.5">
            <MusicPlayer />
            <div className="flex items-center gap-2">
              {directMessage && dmMinimized ? (
                <button
                  type="button"
                  onClick={() => { setDmMinimized(false); setDmUnread(false); }}
                  className="relative shrink-0 rounded-full ring-1 ring-[#2f2f2f] transition hover:ring-[#29b6f6]"
                  aria-label={dmUnread ? 'New private message — reopen chat' : 'Reopen private chat'}
                >
                  <Avatar
                    src={directMessage.contact?.photoURL}
                    name={directMessage.contact?.username || directMessage.contact?.displayName}
                    size="sm"
                  />
                  {dmUnread ? <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-[#181818]" /> : null}
                </button>
              ) : null}
              <button type="button" onClick={() => setOnlineOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-[#262626] bg-[#222222] px-2.5 py-1.5 text-xs font-semibold text-[#29b6f6] transition hover:border-[#29b6f6] hover:bg-[#29b6f6] hover:text-[#141414]" aria-label="Open online users"><AlignJustify size={16} /> Menu</button>
            </div>
          </div>
        </div>
      </section>
      <OnlineUsers open={onlineOpen} onClose={() => setOnlineOpen(false)} users={onlineUsers} currentUser={user} onSelect={setProfileUser} />
      <ProfileModal open={Boolean(profileUser)} user={profileUser} onClose={() => setProfileUser(null)} onOpenPrivate={openDirectMessage} />
    </div>
  );
}
