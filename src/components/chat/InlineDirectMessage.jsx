import { ChevronDown, ChevronUp, Minus, Send, Settings, X } from 'lucide-react';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { findOrCreatePrivateChat, markPrivateMessageSeen, messageWriteError, sendPrivateMessage, watchPrivateChat, watchPrivateMessages } from '../../services/chatService';
import { watchIgnoredUsers } from '../../services/userService';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';
import { notify } from '../common/Toast';

class DirectMessageBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previousProps) {
    if (previousProps.chatId !== this.props.chatId && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (this.state.failed) return <div className="fixed inset-x-3 top-16 z-30 rounded-xl border border-rose-500/30 bg-[#1c1c1c] p-4 text-sm text-rose-200">Private chat could not load. <button type="button" onClick={this.props.onClose} className="ml-2 underline">Return to Main Room</button></div>;
    return this.props.children;
  }
}

function formatTime(timestamp) {
  const date = timestamp?.toDate?.();
  return date ? `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}` : 'now';
}

function DirectMessageView({ chatId, contact, onClose }) {
  const { user } = useAuth();
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [minimized, setMinimized] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError] = useState('');
  const [readyChatId, setReadyChatId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ignoredIds, setIgnoredIds] = useState([]);
  const bottomRef = useRef(null);
  const sendingRef = useRef(false);
  const seenRef = useRef(new Set());
  const lastTapRef = useRef({ id: '', at: 0 });
  const lastReplyAtRef = useRef(0);
  const other = useMemo(() => contact || chat?.memberProfiles?.[chat?.members?.find((uid) => uid !== user?.uid)] || {}, [chat, contact, user?.uid]);
  const isIgnored = Boolean(other?.uid && ignoredIds.includes(other.uid));
  const otherStatus = presenceStatus(other);

  useEffect(() => {
    let active = true;
    setReadyChatId('');
    if (!user?.uid || !contact?.uid) return () => { active = false; };
    findOrCreatePrivateChat(user, contact)
      .then(() => { if (active) setReadyChatId(chatId); })
      .catch((nextError) => {
        console.error('Unable to initialize private chat.', nextError);
        if (active) setError(messageWriteError(nextError));
      });
    return () => { active = false; };
    // Re-run only when the conversation or participant changes, not on every
    // presence heartbeat that refreshes the profile object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, contact?.uid, user?.uid]);

  useEffect(() => watchIgnoredUsers(user?.uid, setIgnoredIds, (nextError) => console.error('Unable to load ignored users.', nextError)), [user?.uid]);
  useEffect(() => {
    if (readyChatId !== chatId) return undefined;
    return watchPrivateChat(chatId, setChat, (nextError) => setError(messageWriteError(nextError)));
  }, [chatId, readyChatId]);
  useEffect(() => {
    if (readyChatId !== chatId) return undefined;
    return watchPrivateMessages(chatId, setMessages, 60, (nextError) => setError(messageWriteError(nextError)));
  }, [chatId, readyChatId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);
  useEffect(() => { seenRef.current.clear(); setReplyTo(null); }, [chatId]);
  useEffect(() => {
    if (!user?.uid) return;
    messages
      .filter((message) => (message.uid || message.authorId) !== user.uid && !message.seenBy?.includes(user.uid))
      .forEach((message) => {
        if (seenRef.current.has(message.id)) return;
        seenRef.current.add(message.id);
        markPrivateMessageSeen(chatId, message.id, user.uid).catch((nextError) => {
          seenRef.current.delete(message.id);
          console.error('Unable to mark private message as seen.', nextError);
        });
      });
  }, [chatId, messages, user?.uid]);

  function triggerReply(message) {
    const now = Date.now();
    if (now - lastReplyAtRef.current < 400) return;
    lastReplyAtRef.current = now;
    setReplyTo(message);
  }

  function handleDoubleClick(event, message) {
    if (event.target?.closest?.('button, a, input, textarea, select, [role="button"]')) return;
    triggerReply(message);
  }

  function handleTouchEnd(event, message) {
    if (event.target?.closest?.('button, a, input, textarea, select, [role="button"]')) return;
    const now = Date.now();
    if (lastTapRef.current.id === message.id && now - lastTapRef.current.at < 300) {
      lastTapRef.current = { id: '', at: 0 };
      triggerReply(message);
      return;
    }
    lastTapRef.current = { id: message.id, at: now };
  }

  async function submit(event) {
    event.preventDefault();
    if (!text.trim() || isIgnored || isSubmitting || sendingRef.current) return;
    try {
      sendingRef.current = true;
      setIsSubmitting(true);
      await sendPrivateMessage({ chatId, author: user, text, attachments: [], replyTo });
      setText('');
      setReplyTo(null);
      setError('');
    } catch (nextError) {
      console.error('Unable to send private message.', nextError);
      setError(messageWriteError(nextError));
      notify.error(messageWriteError(nextError));
    } finally {
      sendingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <section className={`fixed inset-x-0 top-[52px] z-30 border-b border-[#262626] bg-[#141414] shadow-2xl ${minimized ? 'h-auto' : 'h-[min(70dvh,42rem)]'} flex flex-col`} aria-label="Private conversation">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#262626] bg-[#1f1f1f] px-3"><Avatar src={other.photoURL} name={other.displayName || other.username} size="sm" status={otherStatus} /><span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{other.displayName || other.username || 'Private'}</span><button type="button" onClick={() => setCollapsed((value) => !value)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Expand or collapse private chat">{collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}</button><button type="button" onClick={() => setMinimized((value) => !value)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Minimize private chat"><Minus size={17} /></button><button type="button" onClick={() => notify.info('Private chat settings are coming soon.')} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Private chat settings"><Settings size={16} /></button><button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label="Close private chat"><X size={18} /></button></div>
      {!minimized && !collapsed ? <><div className="flex-1 overflow-y-auto p-3 sm:p-4">
        {error ? <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
        {messages.map((message) => {
          const own = message.authorId === user?.uid || message.uid === user?.uid;
          return (
            <div key={message.id} className={`mb-3 flex items-end gap-2 ${own ? 'justify-end' : 'justify-start'}`}>
              {!own ? <Avatar src={message.avatar || message.authorPhoto} name={message.username || message.authorName} size="xs" /> : null}
              <div
                className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${own ? 'bg-[#2a2a2a] text-[#f0f0f0]' : 'bg-[#262626] text-[#e0e0e0]'}`}
                onDoubleClick={(event) => handleDoubleClick(event, message)}
                onTouchEnd={(event) => handleTouchEnd(event, message)}
              >
                {message.replyTo ? (
                  <div className="mb-1.5 rounded-md border-l-2 border-[#29b6f6] bg-black/20 px-2 py-1 text-[11px] text-[#b8b8b8]">
                    <span className="block font-semibold text-[#dedede]">{message.replyTo.authorName}</span>
                    <span className="block truncate">{message.replyTo.text}</span>
                  </div>
                ) : null}
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
                {message.attachments?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {message.attachments.map((attachment, index) => {
                      const file = typeof attachment === 'string' ? { url: attachment, name: 'Uploaded image', type: 'image/' } : attachment;
                      if (!file?.url) return null;
                      const isGif = file.type === 'image/gif' || /\.gif(?:$|[?#])/i.test(file.url);
                      if (file.type?.startsWith('image/') || isGif) {
                        return (
                          <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className={isGif ? 'block w-fit overflow-hidden rounded-lg' : 'block overflow-hidden rounded-lg'}>
                            <img
                              src={file.url}
                              alt={file.name || 'Uploaded image'}
                              loading="lazy"
                              className={isGif ? 'max-w-[200px] sm:max-w-[240px] max-h-[200px] w-auto h-auto object-contain rounded-lg' : 'max-h-60 w-full object-cover'}
                            />
                          </a>
                        );
                      }
                      return <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="rounded-md bg-black/20 px-2 py-1 text-xs text-[#29b6f6]">{file.name || 'Attachment'}</a>;
                    })}
                  </div>
                ) : null}
                <p className="mt-1 text-[10px] text-[#8e8e8e]">{formatTime(message.createdAt)} {own ? (message.seenBy?.length > 1 ? '✓✓' : '✓') : ''}</p>
              </div>
              {own ? <Avatar src={user?.photoURL} name={user?.displayName || user?.username} size="xs" /> : null}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>{replyTo ? <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#262626] bg-[#1c1c1c] px-3 py-1.5 text-xs text-[#b8b8b8]"><div className="min-w-0"><span className="block truncate font-semibold text-[#dedede]">Replying to {replyTo.authorName || replyTo.username}</span>{replyTo.text ? <span className="block truncate text-[11px] text-[#8e8e8e]">{replyTo.text}</span> : null}</div><button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={14} /></button></div> : null}<form onSubmit={submit} className="flex shrink-0 gap-2 border-t border-[#262626] bg-[#1c1c1c] p-2"><input value={text} onChange={(event) => setText(event.target.value)} disabled={isIgnored || isSubmitting} placeholder={isIgnored ? 'This member is ignored' : 'Type a private message…'} className="h-10 min-w-0 flex-1 rounded-full border border-[#262626] bg-[#222222] px-4 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6] disabled:cursor-not-allowed" /><button type="submit" disabled={isIgnored || isSubmitting || !text.trim()} className="grid h-10 w-10 place-items-center rounded-full bg-[#29b6f6] text-[#141414] disabled:opacity-50" aria-label="Send private message"><Send size={17} /></button></form></> : null}
    </section>
  );
}

export default function InlineDirectMessage({ chatId, contact, onClose }) {
  if (!chatId) return null;
  return <DirectMessageBoundary chatId={chatId} onClose={onClose}><DirectMessageView chatId={chatId} contact={contact} onClose={onClose} /></DirectMessageBoundary>;
}
