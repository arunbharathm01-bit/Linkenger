import { MoreHorizontal, Send } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { canManageRooms } from '../../lib/roles';
import { addNewsComment, postNews, watchNews, watchNewsComments } from '../../services/newsService';
import Avatar from '../common/Avatar.jsx';
import Modal from '../common/Modal.jsx';
import SideDrawer from '../common/SideDrawer.jsx';
import { notify } from '../common/Toast';

function formatTime(value) {
  const date = value?.toDate?.();
  return date ? `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}` : 'now';
}

function linkify(text) {
  return String(text || '').split(/(https?:\/\/[^\s]+)/g).map((part, index) => part.match(/^https?:\/\//) ? <a key={`${part}-${index}`} href={part} target="_blank" rel="noreferrer" className="text-[#29b6f6] underline underline-offset-2">{part}</a> : part);
}

function NewsCard({ item }) {
  const { user } = useAuth();
  const { data: comments = [] } = useRealtimeSubscription((setData) => watchNewsComments(item.id, setData), [item.id]);
  const [comment, setComment] = useState('');
  async function submit(event) {
    event.preventDefault();
    try {
      await addNewsComment(item.id, user, comment);
      setComment('');
    } catch (error) {
      notify.error(error.message || 'Unable to add comment.');
    }
  }
  return <article className="border-b border-[#262626] px-4 py-4"><div className="flex items-center gap-2"><Avatar src={item.authorPhoto} name={item.authorName} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{item.authorName}</span><span className="block text-[11px] text-[#8e8e8e]">{formatTime(item.createdAt)}</span></span><button type="button" className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="News options"><MoreHorizontal size={17} /></button></div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#dedede]">{linkify(item.body)}</p><div className="mt-3 flex items-center gap-3 text-xs text-[#8e8e8e]"><span>👍 {item.reactions?.['👍'] || 0}</span><span>👎 {item.reactions?.['👎'] || 0}</span><span>🩷 {item.reactions?.['🩷'] || 0}</span><span>😆 {item.reactions?.['😆'] || 0}</span><span>💬 {comments.length}</span></div><form onSubmit={submit} className="mt-3 flex gap-2"><input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} placeholder="Type your comment" className="h-9 min-w-0 flex-1 rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" /><button type="submit" disabled={!comment.trim()} className="grid h-9 w-9 place-items-center rounded-lg bg-[#29b6f6] text-[#141414] disabled:opacity-50" aria-label="Send comment"><Send size={15} /></button></form></article>;
}

export default function NewsDrawer({ open, onClose }) {
  const { user } = useAuth();
  const { data: news = [] } = useRealtimeSubscription((setData) => watchNews(setData, (error) => console.error('Unable to load news.', error)), []);
  const [composeOpen, setComposeOpen] = useState(false);
  const [body, setBody] = useState('');
  async function submit(event) {
    event.preventDefault();
    try {
      await postNews(user, body);
      setBody('');
      setComposeOpen(false);
      notify.success('News posted.');
    } catch (error) {
      notify.error(error.message || 'Unable to post news.');
    }
  }
  return <><SideDrawer open={open} title="News" onClose={onClose} actions={canManageRooms(user) ? <button type="button" onClick={() => setComposeOpen(true)} className="rounded-lg bg-[#29b6f6] px-2.5 py-1.5 text-xs font-bold text-[#141414]">Post News</button> : null}><div className="flex-1 overflow-y-auto">{news.map((item) => <NewsCard key={item.id} item={item} />)}{!news.length ? <p className="px-4 py-12 text-center text-sm text-[#8e8e8e]">No announcements yet.</p> : null}</div></SideDrawer><Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Post News"><form onSubmit={submit} className="space-y-3"><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} placeholder="Share an announcement…" className="min-h-36 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-sm text-white outline-none focus:border-[#29b6f6]" /><button type="submit" disabled={!body.trim()} className="w-full rounded-lg bg-[#29b6f6] py-2.5 text-sm font-bold text-[#141414] disabled:opacity-50">Post News</button></form></Modal></>;
}
