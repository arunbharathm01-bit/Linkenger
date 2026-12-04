import { ChevronDown, ChevronUp, Flag, Minus, Settings, ShieldOff, X } from 'lucide-react';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { findOrCreatePrivateChat, markPrivateMessageSeen, messageWriteError, watchPrivateChat, watchPrivateMessages } from '../../services/chatService';
import { createUserReport } from '../../services/moderationService';
import { setUserIgnored, watchIgnoredUsers } from '../../services/userService';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';
import { notify } from '../common/Toast';
import VoiceMessageCard from './VoiceMessageCard.jsx';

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

function DirectMessageView({ chatId, contact, minimized, onMinimize, onUnreadChange, onReply, onClose }) {
  const { user } = useAuth();
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [fullScreen, setFullScreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [error, setError] = useState('');
  const [readyChatId, setReadyChatId] = useState('');
  const [ignoredIds, setIgnoredIds] = useState([]);
  const bottomRef = useRef(null);
  const seenRef = useRef(new Set());
  const minimizedLastIdRef = useRef('');
  const wasMinimizedRef = useRef(false);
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
  useEffect(() => {
    if (minimized) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, minimized]);
  useEffect(() => {
    seenRef.current.clear();
    setFullScreen(false);
    setError('');
  }, [chatId]);

  useEffect(() => {
    if (minimized && !wasMinimizedRef.current) {
      minimizedLastIdRef.current = messages[messages.length - 1]?.id || '';
    }
    wasMinimizedRef.current = minimized;
    // Snapshot the last message only at the moment the panel is minimized.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimized]);

  useEffect(() => {
    if (!minimized) {
      onUnreadChange?.(false);
      return;
    }
    const latest = messages[messages.length - 1];
    if (!latest) return;
    const own = (latest.uid || latest.authorId) === user?.uid;
    if (!own && latest.id !== minimizedLastIdRef.current) onUnreadChange?.(true);
  }, [messages, minimized, user?.uid, onUnreadChange]);

  useEffect(() => () => onUnreadChange?.(false), [onUnreadChange]);

  useEffect(() => {
    if (!user?.uid || minimized) return;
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
  }, [chatId, messages, user?.uid, minimized]);

  function triggerReply(message) {
    const now = Date.now();
    if (now - lastReplyAtRef.current < 400) return;
    lastReplyAtRef.current = now;
    onReply?.(message);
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

  if (minimized) return null;

  return (
    <section
      className={`flex ${fullScreen ? 'min-h-0 flex-1' : 'h-[44dvh] min-h-[240px] max-h-[60dvh] shrink-0'} flex-col border-t border-[#262626] bg-[#141414] shadow-[0_-10px_30px_rgba(0,0,0,0.35)]`}
      aria-label="Private conversation"
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#262626] bg-[#1f1f1f] px-3">
        <span className="relative shrink-0"><Avatar src={other.photoURL} name={other.username || other.displayName} size="sm" status={otherStatus} /></span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{other.username || other.displayName || 'Private'}{isIgnored ? <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-rose-300">Ignored</span> : null}</span>
        <button type="button" onClick={() => setFullScreen((value) => !value)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label={fullScreen ? 'Use compact private chat height' : 'Expand private chat to full screen'}>{fullScreen ? <ChevronDown size={17} /> : <ChevronUp size={17} />}</button>
        <button type="button" onClick={onMinimize} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Minimize private chat"><Minus size={17} /></button>
        <button type="button" onClick={() => setSettingsOpen(true)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Private chat settings"><Settings size={16} /></button>
        <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label="Close private chat"><X size={18} /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        {error ? <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
        {messages.map((message) => {
          const own = message.authorId === user?.uid || message.uid === user?.uid;
          const isAudio = message.type === 'audio' && Boolean(message.audioUrl);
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
                    <span className="block truncate">{message.replyTo.text || 'Voice message'}</span>
                  </div>
                ) : null}
                {isAudio ? (
                  <VoiceMessageCard src={message.audioUrl} durationSec={message.durationSec} />
                ) : (
                  message.text ? <p className="whitespace-pre-wrap break-words">{message.text}</p> : null
                )}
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
              {own ? <Avatar src={user?.photoURL} name={user?.username || user?.displayName} size="xs" /> : null}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Private chat settings">
        <div className="space-y-2">
          <div className="mb-3 flex items-center gap-3 rounded-lg border border-[#262626] bg-[#1c1c1c] p-3">
            <Avatar src={other.photoURL} name={other.username || other.displayName} size="sm" status={otherStatus} />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{other.username || other.displayName}</span></span>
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

export default function InlineDirectMessage({ chatId, contact, minimized = false, onMinimize, onUnreadChange, onReply, onClose }) {
  if (!chatId) return null;
  return <DirectMessageBoundary chatId={chatId} onClose={onClose}><DirectMessageView chatId={chatId} contact={contact} minimized={minimized} onMinimize={onMinimize} onUnreadChange={onUnreadChange} onReply={onReply} onClose={onClose} /></DirectMessageBoundary>;
}
