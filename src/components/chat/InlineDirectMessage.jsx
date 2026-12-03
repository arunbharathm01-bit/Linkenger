import { ChevronDown, ChevronUp, Flag, Minus, Send, Settings, ShieldOff, X } from 'lucide-react';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { findOrCreatePrivateChat, markPrivateMessageSeen, messageWriteError, sendPrivateMessage, watchPrivateChat, watchPrivateMessages } from '../../services/chatService';
import { createUserReport } from '../../services/moderationService';
import { setUserIgnored, watchIgnoredUsers } from '../../services/userService';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';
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

function DirectMessageView({ chatId, contact, onClose, onActiveChange }) {
  const { user } = useAuth();
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [minimized, setMinimized] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [error, setError] = useState('');
  const [readyChatId, setReadyChatId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ignoredIds, setIgnoredIds] = useState([]);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false);
  const seenRef = useRef(new Set());
  const minimizedLastIdRef = useRef('');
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
  useEffect(() => { seenRef.current.clear(); setReplyTo(null); setMinimized(false); setFullScreen(false); setUnread(false); }, [chatId]);

  // Keep the parent informed so the Main Room composer is disabled only while
  // this private conversation is actually active.
  useEffect(() => { onActiveChange?.(!minimized); }, [minimized, onActiveChange]);
  useEffect(() => () => onActiveChange?.(false), [onActiveChange]);

  useEffect(() => {
    if (minimized) {
      inputRef.current?.blur();
      return undefined;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [minimized, chatId]);

  useEffect(() => {
    if (!minimized) {
      setUnread(false);
      return;
    }
    const latest = messages[messages.length - 1];
    if (!latest) return;
    const own = (latest.uid || latest.authorId) === user?.uid;
    if (!own && latest.id !== minimizedLastIdRef.current) setUnread(true);
  }, [messages, minimized, user?.uid]);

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

  function toggleMinimized() {
    setMinimized((value) => {
      const next = !value;
      if (next) minimizedLastIdRef.current = messages[messages.length - 1]?.id || '';
      else setUnread(false);
      return next;
    });
  }

  function reopen() {
    setMinimized(false);
    setUnread(false);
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

  async function handleIgnore() {
    if (!user?.uid || !other?.uid) return;
    try {
      await setUserIgnored(user.uid, other.uid, !isIgnored);
      notify.success(isIgnored ? 'Member restored. Direct messages are available again.' : 'Member ignored. Messages are blocked in both directions.');
      setSettingsOpen(false);
    } catch (nextError) {
      notify.error(nextError.message || 'Unable to update ignore state.');
    }
  }

  async function handleReport(event) {
    event.preventDefault();
    try {
      await createUserReport({ reporterId: user?.uid, targetUid: other?.uid, reason: reportReason, details: reportDetails });
      setReportOpen(false);
      setSettingsOpen(false);
      setReportDetails('');
      notify.success('Report sent to the admin team.');
    } catch (nextError) {
      notify.error(nextError.message || 'Unable to send this report.');
    }
  }

  return (
    <section className={`fixed inset-x-0 top-[52px] z-30 flex flex-col border-b border-[#262626] bg-[#141414] shadow-2xl ${minimized ? 'h-auto' : fullScreen ? 'h-[calc(100dvh-52px)]' : 'h-[44dvh]'}`} aria-label="Private conversation">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#262626] bg-[#1f1f1f] px-3">
        <button type="button" onClick={reopen} className="relative shrink-0 rounded-full" aria-label={unread ? 'New private message — open chat' : 'Open private chat'}>
          <Avatar src={other.photoURL} name={other.displayName || other.username} size="sm" status={otherStatus} />
          {minimized && unread ? <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#ef4444] ring-2 ring-[#1f1f1f]" /> : null}
        </button>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{other.displayName || other.username || 'Private'}{isIgnored ? <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-rose-300">Ignored</span> : null}</span>
        <button type="button" onClick={() => setFullScreen((value) => !value)} disabled={minimized} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 disabled:opacity-40" aria-label={fullScreen ? 'Use compact private chat height' : 'Expand private chat to full screen'}>{fullScreen ? <ChevronDown size={17} /> : <ChevronUp size={17} />}</button>
        <button type="button" onClick={toggleMinimized} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Minimize private chat"><Minus size={17} /></button>
        <button type="button" onClick={() => setSettingsOpen(true)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Private chat settings"><Settings size={16} /></button>
        <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label="Close private chat"><X size={18} /></button>
      </div>

      {!minimized ? (
        <>
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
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
          </div>
          {replyTo ? <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#262626] bg-[#1c1c1c] px-3 py-1.5 text-xs text-[#b8b8b8]"><div className="min-w-0"><span className="block truncate font-semibold text-[#dedede]">Replying to {replyTo.authorName || replyTo.username}</span>{replyTo.text ? <span className="block truncate text-[11px] text-[#8e8e8e]">{replyTo.text}</span> : null}</div><button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={14} /></button></div> : null}
          <form onSubmit={submit} className="flex shrink-0 gap-2 border-t border-[#262626] bg-[#1c1c1c] p-2">
            <input ref={inputRef} value={text} onChange={(event) => setText(event.target.value)} disabled={isIgnored || isSubmitting} placeholder={isIgnored ? 'Direct messages are blocked while ignored' : 'Type a private message…'} className="h-10 min-w-0 flex-1 rounded-full border border-[#262626] bg-[#222222] px-4 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6] disabled:cursor-not-allowed" />
            <button type="submit" disabled={isIgnored || isSubmitting || !text.trim()} className="grid h-10 w-10 place-items-center rounded-full bg-[#29b6f6] text-[#141414] disabled:opacity-50" aria-label="Send private message"><Send size={17} /></button>
          </form>
        </>
      ) : null}

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Private chat settings">
        <div className="space-y-2">
          <div className="mb-3 flex items-center gap-3 rounded-lg border border-[#262626] bg-[#1c1c1c] p-3">
            <Avatar src={other.photoURL} name={other.displayName || other.username} size="sm" status={otherStatus} />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{other.displayName || other.username}</span><span className="block text-xs text-[#8e8e8e]">@{other.username || 'member'}</span></span>
          </div>
          <button type="button" onClick={() => setReportOpen(true)} className="flex w-full items-center gap-3 rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-white"><Flag size={17} className="text-[#29b6f6]" />Report member</button>
          <button type="button" onClick={handleIgnore} className="flex w-full items-center gap-3 rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-rose-300"><ShieldOff size={17} />{isIgnored ? 'Unignore member' : 'Ignore member'}</button>
          <p className="px-1 pt-1 text-xs leading-5 text-[#8e8e8e]">Ignoring is two-way: main-room messages from this member are hidden and direct messages are blocked in both directions until you unignore.</p>
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report member">
        <form onSubmit={handleReport} className="space-y-3">
          <label className="block text-sm text-[#dedede]">Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-white outline-none focus:border-[#29b6f6]"><option>Harassment</option><option>Spam</option><option>Impersonation</option><option>Unsafe content</option><option>Other</option></select></label>
          <label className="block text-sm text-[#dedede]">Optional note<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} className="mt-1.5 min-h-24 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-white outline-none focus:border-[#29b6f6]" /></label>
          <Button type="submit" className="w-full">Send report</Button>
        </form>
      </Modal>
    </section>
  );
}

export default function InlineDirectMessage({ chatId, contact, onClose, onActiveChange }) {
  if (!chatId) return null;
  return <DirectMessageBoundary chatId={chatId} onClose={onClose}><DirectMessageView chatId={chatId} contact={contact} onClose={onClose} onActiveChange={onActiveChange} /></DirectMessageBoundary>;
}
