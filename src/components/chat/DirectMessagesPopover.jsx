import { CheckCheck, MessageCircle, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { watchPrivateChats, watchPrivateMessages } from '../../services/chatService';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';

function contactFor(chat, uid) {
  const otherUid = chat.members?.find((memberUid) => memberUid !== uid);
  return chat.memberProfiles?.[otherUid] || { uid: otherUid, displayName: 'Member', username: 'member', photoURL: '' };
}

function PrivateChatRow({ chat, uid, onOpen, onDismiss }) {
  const contact = contactFor(chat, uid);
  const [unread, setUnread] = useState(0);

  useEffect(() => watchPrivateMessages(chat.id, (messages) => {
    setUnread(messages.filter((message) => (message.uid || message.authorId) !== uid && !message.seenBy?.includes(uid)).length);
  }, 50, (error) => console.error('Unable to load private unread count.', error)), [chat.id, uid]);

  return (
    <div className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-white/5">
      <button type="button" onClick={() => onOpen({ chatId: chat.id, contact })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <Avatar src={contact.photoURL} name={contact.username || contact.displayName} size="sm" status={presenceStatus(contact)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#ededed]">{contact.username || contact.displayName}</span>
          <span className="block truncate text-xs text-[#8e8e8e]">{chat.lastMessage || 'Start a private conversation'}</span>
        </span>
        {unread ? <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#ef4444] px-1 text-[10px] font-bold text-white">{unread > 4 ? '4+' : unread}</span> : null}
      </button>
      <button type="button" onClick={onDismiss} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label={`Dismiss ${contact.username || contact.displayName}`}><X size={15} /></button>
    </div>
  );
}

export default function DirectMessagesPopover({ open, onClose, onOpenChat }) {
  const { user } = useAuth();
  const { data: chats = [] } = useRealtimeSubscription(
    (setData) => watchPrivateChats(user?.uid, setData, (error) => console.error('Unable to load private chats.', error)),
    [user?.uid],
  );
  const [dismissed, setDismissed] = useState([]);
  const [markAllRead, setMarkAllRead] = useState(false);
  const visibleChats = useMemo(() => chats.filter((chat) => !dismissed.includes(chat.id)), [chats, dismissed]);

  if (!open) return null;
  return (
    <div className="absolute right-12 top-11 z-50 w-[min(22rem,calc(100vw-1rem))] rounded-xl border border-[#262626] bg-[#1c1c1c] p-2 shadow-2xl" role="dialog" aria-label="Private messages">
      <div className="flex items-center gap-2 border-b border-[#262626] px-2 pb-2">
        <MessageCircle size={16} className="text-[#29b6f6]" /><span className="flex-1 text-sm font-bold text-white">Private</span>
        <label className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-[#29b6f6]" title="Mark all read"><input type="checkbox" checked={markAllRead} onChange={(event) => setMarkAllRead(event.target.checked)} className="sr-only" /><CheckCheck size={16} aria-label="Mark all private chats read" /></label>
        <button type="button" onClick={() => setDismissed(visibleChats.map((chat) => chat.id))} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-rose-300" aria-label="Clear private chat list" title="Clear list"><Trash2 size={15} /></button>
      </div>
      <div className="max-h-80 overflow-y-auto py-1">
        {visibleChats.map((chat) => (
          <PrivateChatRow
            key={chat.id}
            chat={chat}
            uid={user?.uid}
            onOpen={(message) => { onOpenChat(message); onClose(); }}
            onDismiss={() => setDismissed((items) => [...items, chat.id])}
          />
        ))}
        {!visibleChats.length ? <p className="px-3 py-7 text-center text-sm text-[#8e8e8e]">No private conversations.</p> : null}
      </div>
    </div>
  );
}
