import { Crown, Pin, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import Avatar from '../common/Avatar.jsx';
import VoiceMessageCard from './VoiceMessageCard.jsx';

function getYouTubeId(text) {
  const match = text?.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return match?.[1] || null;
}

function formatTime(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return 'now';
  return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function isSystemMessage(message) {
  return message.type === 'system' || message.kind === 'system' || message.isSystem;
}

function systemText(message) {
  const username = message.username || message.authorName || 'A member';
  const action = message.action || message.event || (message.text?.includes('left') ? 'left' : 'joined');
  return `(!) ${username} has ${action} the room`;
}

function YouTubeEmbed({ videoId }) {
  const [playing, setPlaying] = useState(false);
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-[#262626] bg-[#1c1c1c]">
      {playing ? <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} title="YouTube video" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /> : <button type="button" onClick={() => setPlaying(true)} className="group relative block aspect-video w-full overflow-hidden"><img src={thumbnail} alt="YouTube video preview" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /><span className="absolute inset-0 grid place-items-center bg-black/20"><span className="rounded-full bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-lg">Play on YouTube</span></span></button>}
    </div>
  );
}

export default function MessageCard({ message, onReply, onProfile }) {
  const lastTapRef = useRef(0);
  const lastReplyAtRef = useRef(0);
  const deleted = Boolean(message.deletedAt);
  const videoId = getYouTubeId(message.text);
  const username = message.username || message.authorName || 'Member';
  const avatar = message.avatar || message.authorPhoto;
  const role = message.role || message.authorRole || 'user';
  const isAudio = message.type === 'audio' && Boolean(message.audioUrl);

  function isInteractive(target) {
    return Boolean(target?.closest?.('button, a, input, textarea, select, [role="button"]'));
  }

  function triggerReply() {
    const now = Date.now();
    if (now - lastReplyAtRef.current < 400) return;
    lastReplyAtRef.current = now;
    onReply?.(message);
  }

  function handleDoubleClick(event) {
    if (isInteractive(event.target)) return;
    triggerReply();
  }

  function handleTouchEnd(event) {
    if (isInteractive(event.target)) return;
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      triggerReply();
      return;
    }
    lastTapRef.current = now;
  }

  if (isSystemMessage(message)) {
    return <div className="px-2 py-2 text-xs text-[#8e8e8e]">{systemText(message)}</div>;
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      onDoubleClick={handleDoubleClick}
      onTouchEnd={handleTouchEnd}
      className="group touch-manipulation px-2 py-3 transition hover:bg-white/[0.025] sm:px-3"
    >
      <div className="flex gap-2.5 sm:gap-3">
        <button type="button" onClick={() => onProfile?.({ uid: message.uid || message.authorId, username, displayName: message.authorName || username, photoURL: avatar, role })} className="shrink-0 rounded-full" aria-label={`View ${username}'s profile`}><Avatar src={avatar} name={username} size="sm" /></button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            {role === 'admin' ? <Crown size={15} className="shrink-0 text-[#29b6f6]" /> : <ShieldCheck size={14} className="shrink-0 text-[#8e8e8e]" />}
            <button type="button" onClick={() => onProfile?.({ uid: message.uid || message.authorId, username, displayName: message.authorName || username, photoURL: avatar, role })} className="truncate text-left text-sm font-bold text-[#f0f0f0] hover:text-[#29b6f6]">{username}</button>
            {message.pinned ? <Pin size={13} className="shrink-0 text-[#29b6f6]" /> : null}
            <time className="ml-auto shrink-0 text-[11px] text-[#8e8e8e]">{formatTime(message.createdAt)}</time>
          </div>
          {message.replyTo ? (
            <div className="mt-1.5 flex min-w-0 items-center gap-2 rounded-md bg-[#222222] px-2 py-1.5 text-xs text-[#b8b8b8]">
              <Avatar src={message.replyTo.avatar} name={message.replyTo.authorName} size="xs" />
              <span className="shrink-0 font-semibold text-[#dedede]">{message.replyTo.authorName}</span>
              <span className="min-w-0 truncate">{message.replyTo.text}</span>
            </div>
          ) : null}
          {deleted ? (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm italic leading-6 text-[#8e8e8e]">Message deleted</p>
          ) : (!isAudio || message.text?.trim()) ? (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#e0e0e0]">{message.text}</p>
          ) : null}
          {!deleted && isAudio ? <VoiceMessageCard src={message.audioUrl} durationSec={message.durationSec} className="mt-1.5" /> : null}
          {!deleted && videoId ? <YouTubeEmbed videoId={videoId} /> : null}
          {message.attachments?.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {message.attachments.map((attachment, index) => {
                const file = typeof attachment === 'string' ? { url: attachment, name: 'Uploaded image', type: 'image/' } : attachment;
                if (!file?.url) return null;
                const isGif = file.type === 'image/gif' || /\.gif(?:$|[?#])/i.test(file.url);
                if (file.type?.startsWith('image/') || isGif) {
                  return (
                    <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className={isGif ? 'block w-fit overflow-hidden rounded-lg border border-[#262626]' : 'block overflow-hidden rounded-lg border border-[#262626]'}>
                      <img
                        src={file.url}
                        alt={file.name || 'Uploaded image'}
                        loading="lazy"
                        className={isGif ? 'max-w-[200px] sm:max-w-[240px] max-h-[200px] w-auto h-auto object-contain rounded-lg' : 'max-h-72 w-full object-cover'}
                      />
                    </a>
                  );
                }
                return <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-sm text-[#29b6f6]">{file.name || 'Attachment'}</a>;
              })}
            </div>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}
