import { Copy, Edit3, Pin, Reply, Smile, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Tooltip from '../common/Tooltip.jsx';

function getYouTubeId(text) {
  const match = text?.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return match?.[1] || null;
}

function YouTubeEmbed({ videoId }) {
  const [playing, setPlaying] = useState(false);
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-slate-950/55">
      {playing ? <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} title="YouTube video" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /> : <button type="button" onClick={() => setPlaying(true)} className="group relative block aspect-video w-full overflow-hidden"><img src={thumbnail} alt="YouTube video preview" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /><span className="absolute inset-0 grid place-items-center bg-slate-950/20"><span className="rounded-full bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-lg">Play on YouTube</span></span></button>}
    </div>
  );
}

export default function MessageCard({ message, currentUser, onReply, onEdit, onDelete, onReact }) {
  const isOwn = message.authorId === currentUser?.uid;
  const isAdmin = currentUser?.role === 'admin';
  const deleted = Boolean(message.deletedAt);
  const canEdit = isOwn && (!message.createdAt?.toMillis || Date.now() - message.createdAt.toMillis() < 15 * 60 * 1000);
  const videoId = getYouTubeId(message.text);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`group rounded-2xl p-3 transition hover:bg-white/5 ${isOwn ? 'bg-brand-500/5' : ''}`}
    >
      <div className="flex gap-3">
        <Avatar src={message.authorPhoto} name={message.authorName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">{message.authorName}</span>
            {message.authorRole !== 'user' ? <Badge tone={message.authorRole === 'admin' ? 'red' : 'amber'}>{message.authorRole}</Badge> : null}
            <time className="text-xs text-slate-500">{message.createdAt?.toDate ? message.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'now'}</time>
            {message.editedAt ? <span className="text-xs text-slate-500">edited</span> : null}
            {message.pinned ? <Pin size={13} className="text-brand-400" /> : null}
          </div>
          {message.replyTo ? <div className="mt-2 rounded-lg border-l-2 border-brand-400 bg-white/5 px-3 py-2 text-xs text-slate-400">Replying to {message.replyTo.authorName}: {message.replyTo.text}</div> : null}
          <p className={`mt-1 whitespace-pre-wrap break-words text-sm leading-6 ${deleted ? 'italic text-slate-500' : 'text-slate-200'}`}>
            {deleted ? 'Message deleted' : message.text}
          </p>
          {!deleted && videoId ? <YouTubeEmbed videoId={videoId} /> : null}
          {message.attachments?.length ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {message.attachments.map((attachment, index) => {
                const file = typeof attachment === 'string'
                  ? { url: attachment, name: 'Uploaded image', type: 'image/' }
                  : attachment;

                if (!file?.url) return null;

                return file.type?.startsWith('image/') ? (
                  <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-line">
                    <img src={file.url} alt={file.name || 'Uploaded image'} loading="lazy" className="max-h-72 w-full object-cover" />
                  </a>
                ) : (
                  <a key={`${file.url}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-white/5 px-3 py-2 text-sm text-brand-400">{file.name || 'Attachment'}</a>
                );
              })}
            </div>
          ) : null}
          {message.seenBy?.length > 1 ? <p className="mt-2 text-xs text-slate-500">Seen by {message.seenBy.length - 1}</p> : null}
          {message.reactions && Object.keys(message.reactions).length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {Object.entries(message.reactions).map(([emoji, users]) => (
                <button key={emoji} onClick={() => onReact(message, emoji)} className="rounded-full bg-white/8 px-2 py-1 text-xs text-slate-200">
                  {emoji} {users.length}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {!deleted ? (
          <div className="flex shrink-0 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            {[
              [Reply, 'Reply', () => onReply(message)],
              [Smile, 'React', () => onReact(message, '👍')],
              [Copy, 'Copy', () => navigator.clipboard.writeText(message.text)],
              ...(canEdit ? [[Edit3, 'Edit', () => onEdit(message)]] : []),
              ...(isOwn || isAdmin ? [[Trash2, 'Delete', () => onDelete(message)]] : []),
            ].map(([Icon, label, action]) => (
              <Tooltip key={label} label={label}>
                <button type="button" onClick={action} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white">
                  <Icon size={18} />
                </button>
              </Tooltip>
            ))}
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}
