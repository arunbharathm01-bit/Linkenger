import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, MessageCircle } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import ChatInput from '../components/chat/ChatInput.jsx';
import MessageCard from '../components/chat/MessageCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useOptimisticMessages } from '../hooks/useOptimisticMessages';
import { createOptimisticMessage, deletePrivateMessage, editPrivateMessage, markPrivateMessageSeen, reactToPrivateMessage, sendPrivateMessage, watchPrivateChats, watchPrivateMessageReactions, watchPrivateMessages } from '../services/chatService';

export default function PrivateChat() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [chats, setChats] = useState([]);
  const [reactions, setReactions] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const bottomRef = useRef(null);
  const subscribeToMessages = useCallback((callback) => watchPrivateMessages(chatId, callback), [chatId]);
  const { messages, addOptimisticMessage, rejectOptimisticMessage } = useOptimisticMessages(chatId, subscribeToMessages);

  useEffect(() => watchPrivateChats(user.uid, setChats), [user.uid]);
  useEffect(() => {
    if (!chatId || !messages.length) {
      setReactions({});
      return undefined;
    }
    const reactionState = {};
    const unsubscribers = messages
      .filter((message) => !message.isOptimistic && !message.pending)
      .map((message) => watchPrivateMessageReactions(chatId, message.id, (next) => {
      reactionState[message.id] = next;
      setReactions({ ...reactionState });
      }));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [chatId, messages]);
  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages.length]);
  useEffect(() => {
    if (!chatId || !user?.uid) return;
    messages
      .filter((message) => !message.isOptimistic && (message.uid || message.authorId) !== user.uid && !message.seenBy?.includes(user.uid))
      .forEach((message) => markPrivateMessageSeen(chatId, message.id, user.uid).catch(() => {}));
  }, [chatId, messages, user?.uid]);

  const active = chats.find((item) => item.id === chatId);
  const other = active ? Object.values(active.memberProfiles || {}).find((item) => item.uid !== user.uid) : null;

  async function handleSend(text, attachments) {
    if (!chatId || !user?.uid) throw new Error('Conversation is still loading. Try again in a moment.');

    const optimisticMessage = createOptimisticMessage({ author: user, text, attachments, replyTo });
    addOptimisticMessage(optimisticMessage);
    try {
      await sendPrivateMessage({
        chatId,
        author: user,
        text,
        attachments,
        replyTo,
        clientMessageId: optimisticMessage.clientMessageId,
      });
    } catch (error) {
      rejectOptimisticMessage(optimisticMessage);
      console.error('Private message submission failed.', error);
      throw error;
    }
  }

  return (
    <div className="glass flex h-[calc(100dvh-112px)] min-h-[620px] overflow-hidden rounded-3xl">
      <aside className={`${chatId ? 'hidden md:block' : 'block w-full'} shrink-0 border-r border-line bg-slate-950/35 p-4 md:w-72`}>
        <h1 className="mb-4 font-bold text-white">Private Chats</h1>
        {chats.map((chat) => {
          const peer = Object.values(chat.memberProfiles || {}).find((item) => item.uid !== user.uid);
          return (
            <button key={chat.id} onClick={() => navigate(`/app/private/${chat.id}`)} className={`mb-1 w-full rounded-xl px-3 py-2 text-left text-sm transition ${chat.id === chatId ? 'bg-brand-500/15 text-brand-400' : 'text-slate-300 hover:bg-white/7'}`}>
              <span className="block font-semibold">{peer?.displayName || 'Direct chat'}</span>
              <span className="block truncate text-xs text-slate-500">{chat.lastMessage || 'No messages yet'}</span>
            </button>
          );
        })}
        {!chats.length ? <p className="text-sm text-slate-400">Start a direct message from user search in Friends.</p> : null}
      </aside>
      <section className={`${chatId ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
        {chatId ? (
          <>
            <div className="flex items-center gap-2 border-b border-line p-4"><Button type="button" variant="ghost" className="h-9 w-9 px-0 md:hidden" onClick={() => navigate('/app/private')} aria-label="Back to conversations"><ChevronLeft size={18} /></Button><div className="min-w-0"><h2 className="truncate font-bold text-white">{other?.displayName || 'Direct chat'}</h2><p className="truncate text-sm text-slate-400">@{other?.username}</p></div></div>
            <div className="flex-1 overflow-y-auto p-4">
              {!messages.length ? (
                <div className="grid h-full min-h-[240px] place-items-center text-center">
                  <div>
                    <p className="text-lg font-semibold text-white">Start the conversation</p>
                    <p className="mt-1 text-sm text-slate-400">Say hi to {other?.displayName || 'your friend'}.</p>
                  </div>
                </div>
              ) : null}
              {messages.map((message) => (
                <MessageCard
                  key={message.id}
                  message={{ ...message, reactions: reactions[message.id] || {} }}
                  currentUser={user}
                  onReply={setReplyTo}
                  onEdit={setEditing}
                  onDelete={(item) => deletePrivateMessage(chatId, item.id)}
                  onReact={(item, emoji) => reactToPrivateMessage(chatId, item.id, emoji, user.uid, item.reactions?.[emoji]?.includes(user.uid))}
                />
              ))}
              <div ref={bottomRef} />
            </div>
            <ChatInput
              roomId={`private-${chatId}`}
              user={user}
              disabled={user?.isMuted}
              replyTo={replyTo}
              editing={editing}
              onCancelReply={() => { setReplyTo(null); setEditing(null); }}
              onSend={handleSend}
              onEdit={async (id, text) => { await editPrivateMessage(chatId, id, text); setEditing(null); }}
            />
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div><MessageCircle className="mx-auto text-brand-400" size={42} /><h2 className="mt-4 text-2xl font-bold text-white">Choose a conversation</h2><p className="mt-2 text-slate-400">Your private chats update in realtime.</p><Button className="mt-5" variant="secondary" onClick={() => navigate('/app/friends')}>Find Friends</Button></div>
          </div>
        )}
      </section>
    </div>
  );
}
