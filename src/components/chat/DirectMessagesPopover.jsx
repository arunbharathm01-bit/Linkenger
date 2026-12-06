import { CheckCheck, MessageCircle, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { markPrivateChatRead, watchPrivateChats, watchPrivateMessages } from '../../services/chatService';
import { forgetPrivateThreads, privateThreadTimestamp, readPrivateThreads, rememberPrivateThread } from '../../lib/privateThreads';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';
import { notify } from '../common/Toast';

function contactFor(chat, uid) {
  const otherUid = chat.members?.find((memberUid) => memberUid !== uid);
  return chat.memberProfiles?.[otherUid] || { uid: otherUid, displayName: 'Member', username: 'member', photoURL: '' };
}

function formatThreadTime(value) {
  const date = new Date(privateThreadTimestamp(value));
  if (!Number.isFinite(date.getTime()) || !date.getTime()) return '';
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  if (date.getFullYear() === now.getFullYear()) return `${date.getDate()}/${date.getMonth() + 1}`;
  return `${date.getDate()}/${date.getMonth() + 1}/${String(date.getFullYear()).slice(-2)}`;
}

function readDismissed(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function PrivateChatRow({ thread, uid, onOpen, onDismiss }) {
  const contact = thread.contact;
  const [unread, setUnread] = useState(0);

  useEffect(() => watchPrivateMessages(thread.id, (messages) => {
    setUnread(messages.filter((message) => (message.uid || message.authorId) !== uid && !message.seenBy?.includes(uid)).length);
  }, 50, (error) => console.error('Unable to load private unread count.', error)), [thread.id, uid]);

  return (
    <div className="flex items-center gap-1 rounded-lg px-1.5 py-2 transition hover:bg-white/5">
      <button type="button" onClick={() => onOpen(thread)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <Avatar src={contact.photoURL} name={contact.username || contact.displayName} size="sm" status={presenceStatus(contact)} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#ededed]">{contact.username || contact.displayName}</span>
            <span className="shrink-0 text-[10px] text-[#8e8e8e]">{formatThreadTime(thread.updatedAt)}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs text-[#8e8e8e]">{thread.lastMessage || 'Start a private conversation'}</span>
            {unread ? <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#ef4444] px-1 text-[10px] font-bold text-white">{unread > 4 ? '4+' : unread}</span> : null}
          </span>
        </span>
      </button>
      <button type="button" onClick={() => onDismiss(thread)} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label={`Dismiss ${contact.username || contact.displayName}`}><X size={15} /></button>
    </div>
  );
}

export default function DirectMessagesPopover({ open, onClose, onOpenChat }) {
  const { user } = useAuth();
  const dismissalKey = user?.uid ? `linkenger-private-dismissed-${user.uid}` : 'linkenger-private-dismissed';
  const { data: chats = [] } = useRealtimeSubscription(
    (setData) => watchPrivateChats(user?.uid, setData, (error) => console.error('Unable to load private chats.', error)),
    [user?.uid],
  );
  const [cached, setCached] = useState(() => readPrivateThreads(user?.uid));
  const [dismissed, setDismissed] = useState({});

  useEffect(() => {
    setDismissed(readDismissed(dismissalKey));
  }, [dismissalKey]);

  useEffect(() => {
    try {
      localStorage.setItem(dismissalKey, JSON.stringify(dismissed));
    } catch {
      // Ignore storage failures.
    }
  }, [dismissalKey, dismissed]);

  useEffect(() => {
    if (!open) return;
    setCached(readPrivateThreads(user?.uid));
  }, [open, user?.uid]);

  useEffect(() => {
    if (!user?.uid || !chats.length) return;
    chats.forEach((chat) => {
      rememberPrivateThread(user.uid, {
        id: chat.id,
        contact: contactFor(chat, user.uid),
        lastMessage: chat.lastMessage || '',
        updatedAt: chat.updatedAt,
      });
    });
    setCached(readPrivateThreads(user.uid));
  }, [chats, user?.uid]);

  const threads = useMemo(() => {
    const merged = new Map();
    cached.forEach((thread) => merged.set(thread.id, { ...thread, updatedAt: privateThreadTimestamp(thread.updatedAt) }));
    chats.forEach((chat) => {
      const existing = merged.get(chat.id);
      merged.set(chat.id, {
        id: chat.id,
        contact: contactFor(chat, user.uid),
        lastMessage: chat.lastMessage || '',
        updatedAt: privateThreadTimestamp(chat.updatedAt) || existing?.updatedAt || Date.now(),
      });
    });
    return [...merged.values()].sort((first, second) => second.updatedAt - first.updatedAt);
  }, [cached, chats, user?.uid]);

  const visibleThreads = useMemo(
    () => threads.filter((thread) => !dismissed[thread.id] || thread.updatedAt > Number(dismissed[thread.id] || 0)),
    [threads, dismissed],
  );

  function handleOpen(thread) {
    rememberPrivateThread(user?.uid, thread);
    markPrivateChatRead(thread.id, user?.uid).catch((error) => console.error('Unable to clear private unread messages.', error));
    onOpenChat({ chatId: thread.id, contact: thread.contact });
    onClose();
  }

  function handleDismiss(thread) {
    setDismissed((items) => ({ ...items, [thread.id]: Date.now() }));
    forgetPrivateThreads(user?.uid, [thread.id]);
  }

  function handleClear() {
    const now = Date.now();
    setDismissed((items) => {
      const next = { ...items };
      visibleThreads.forEach((thread) => { next[thread.id] = now; });
      return next;
    });
    forgetPrivateThreads(user?.uid, visibleThreads.map((thread) => thread.id));
  }

  async function handleMarkAllRead() {
    try {
      await Promise.all(visibleThreads.map((thread) => markPrivateChatRead(thread.id, user?.uid)));
      notify.success('Private chats marked as read.');
    } catch (error) {
      console.error('Unable to mark all private chats read.', error);
      notify.error('Unable to mark all private chats read.');
    }
  }

  if (!open) return null;
  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1rem))] rounded-xl border border-[#262626] bg-[#1c1c1c] p-2 shadow-2xl max-sm:fixed max-sm:left-1/2 max-sm:right-auto max-sm:top-[56px] max-sm:-translate-x-1/2" role="dialog" aria-label="Private messages">
      <div className="flex items-center gap-2 border-b border-[#262626] px-2 pb-2">
        <MessageCircle size={16} className="text-[#29b6f6]" /><span className="flex-1 text-sm font-bold text-white">Private</span>
        <button type="button" onClick={handleMarkAllRead} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-[#29b6f6]" title="Mark all read" aria-label="Mark all private chats read"><CheckCheck size={16} /></button>
        <button type="button" onClick={handleClear} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-rose-300" aria-label="Clear private chat list" title="Clear list"><Trash2 size={15} /></button>
      </div>
      <div className="max-h-80 overflow-y-auto py-1">
        {visibleThreads.map((thread) => (
          <PrivateChatRow
            key={thread.id}
            thread={thread}
            uid={user?.uid}
            onOpen={handleOpen}
            onDismiss={handleDismiss}
          />
        ))}
        {!threads.length ? <p className="px-3 py-7 text-center text-sm text-[#8e8e8e]">No private conversations.</p> : null}
      </div>
    </div>
  );
}
