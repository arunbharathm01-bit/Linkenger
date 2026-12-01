import { Copy, Crown, Edit3, Pin, Reply, ShieldCheck, Smile, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import Avatar from '../common/Avatar.jsx';
import Tooltip from '../common/Tooltip.jsx';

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

export default function MessageCard({ message, currentUser, onReply, onEdit, onDelete, onReact }) {
  const isOwn = (message.uid || message.authorId) === currentUser?.uid;
  const isAdmin = currentUser?.role === 'admin';
  const isPending = Boolean(message.isOptimistic || message.pending);
  const deleted = Boolean(message.deletedAt);
  const canEdit = !isPending && isOwn && (!message.createdAt?.toMillis || Date.now() - message.createdAt.toMillis() < 15 * 60 * 1000);
  const videoId = getYouTubeId(message.text);
  const username = message.username || message.authorName || 'Member';
  const avatar = message.avatar || message.authorPhoto;
  const role = message.role || message.authorRole || 'user';

  if (isSystemMessage(message)) {
    return <div className="px-2 py-2 text-xs text-[#8e8e8e]">{systemText(message)}</div>;
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="group px-2 py-3 transition hover:bg-white/[0.025] sm:px-3"
    >
      <div className="flex gap-2.5 sm:gap-3">
        <Avatar src={avatar} name={username} status={message.status} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            {role === 'admin' ? <Crown size={15} className="shrink-0 text-[#29b6f6]" /> : <ShieldCheck size={14} className="shrink-0 text-[#8e8e8e]" />}
            <span className="truncate text-sm font-bold text-[#f0f0f0]">{username}</span>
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
          <p className={`mt-1 whitespace-pre-wrap break-words text-sm leading-6 ${deleted ? 'italic text-[#8e8e8e]' : 'text-[#e0e0e0]'}`}>
            {deleted ? 'Message deleted' : message.text}
          </p>
          {!deleted && videoId ? <YouTubeEmbed videoId={videoId} /> : null}
          {message.attachments?.length ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {message.attachments.map((attachment, index) => {
                const file = typeof attachment === 'string' ? { url: attachment, name: 'Uploaded image', type: 'image/' } : attachment;
                if (!file?.url) return null;
                return file.type?.startsWith('image/') ? (
                  <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-[#262626]"><img src={file.url} alt={file.name || 'Uploaded image'} loading="lazy" className="max-h-72 w-full object-cover" /></a>
                ) : <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-sm text-[#29b6f6]">{file.name || 'Attachment'}</a>;
              })}
            </div>
          ) : null}
          {!deleted ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => onReact(message, '😊')} className="rounded-full px-1.5 py-0.5 text-xs text-[#8e8e8e] transition hover:bg-[#222222] hover:text-[#29b6f6]" aria-label="Add a reaction">😊+</button>
              {message.reactions && Object.keys(message.reactions).map(([emoji, users]) => <button key={emoji} type="button" onClick={() => onReact(message, emoji)} className="rounded-full bg-[#222222] px-2 py-0.5 text-xs text-[#dedede]">{emoji} {users.length}</button>)}
              {message.seenBy?.length > 1 ? <span className="text-[11px] text-[#8e8e8e]">Seen by {message.seenBy.length - 1}</span> : null}
            </div>
          ) : null}
        </div>
        {!deleted && !isPending ? (
          <div className="hidden shrink-0 items-start gap-0.5 opacity-0 transition group-hover:flex group-hover:opacity-100 focus-within:flex focus-within:opacity-100 sm:flex">
            {[
              [Reply, 'Reply', () => onReply(message)],
              [Smile, 'React', () => onReact(message, '👍')],
              [Copy, 'Copy', () => navigator.clipboard.writeText(message.text)],
              ...(canEdit ? [[Edit3, 'Edit', () => onEdit(message)]] : []),
              ...(isOwn || isAdmin ? [[Trash2, 'Delete', () => onDelete(message)]] : []),
            ].map(([Icon, label, action]) => <Tooltip key={label} label={label}><button type="button" onClick={action} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] transition hover:bg-[#222222] hover:text-white"><Icon size={15} /></button></Tooltip>)}
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}
