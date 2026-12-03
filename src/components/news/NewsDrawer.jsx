import { MoreHorizontal, Send, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import { canManageRooms } from '../../lib/roles';
import {
  NEWS_REACTIONS,
  addNewsComment,
  clearNewsReaction,
  deleteNews,
  postNews,
  setNewsReaction,
  watchNews,
  watchNewsComments,
  watchNewsReactions,
} from '../../services/newsService';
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
  const { data: reactions = [] } = useRealtimeSubscription((setData) => watchNewsReactions(item.id, setData), [item.id]);
  const [comment, setComment] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const mine = reactions.find((reaction) => reaction.uid === user?.uid);
  const canDelete = canManageRooms(user);
  const reactionCounts = NEWS_REACTIONS.map((emoji) => ({ emoji, count: reactions.filter((reaction) => reaction.emoji === emoji).length }));

  async function submit(event) {
    event.preventDefault();
    try {
      await addNewsComment(item.id, user, comment);
      setComment('');
    } catch (error) {
      notify.error(error.message || 'Unable to add comment.');
    }
  }

  async function react(emoji) {
    if (!user?.uid) return;
    try {
      if (mine?.emoji === emoji) await clearNewsReaction(item.id, user.uid);
      else await setNewsReaction(item.id, user, emoji);
    } catch (error) {
      notify.error(error.message || 'Unable to save this reaction.');
    }
  }

  async function removePost() {
    try {
      await deleteNews(item.id);
      notify.success('News post deleted.');
    } catch (error) {
      notify.error(error.message || 'Unable to delete this post.');
    }
  }

  return (
    <article className="border-b border-[#262626] px-4 py-4">
      <div className="flex items-center gap-2">
        <Avatar src={item.authorPhoto} name={item.authorName} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-white">{item.authorName}</span>
          <span className="block text-[11px] text-[#8e8e8e]">{formatTime(item.createdAt)}</span>
        </span>
        <button type="button" onClick={() => setMenuOpen((value) => !value)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="News options" aria-expanded={menuOpen}><MoreHorizontal size={17} /></button>
      </div>

      {menuOpen ? (
        <div className="mt-2 rounded-xl border border-[#262626] bg-[#1f1f1f] p-2">
          <div className="flex items-center justify-between gap-1">
            {NEWS_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => react(emoji)}
                className={`grid h-9 flex-1 place-items-center rounded-lg text-lg transition ${mine?.emoji === emoji ? 'bg-[#29b6f6]/20 ring-1 ring-[#29b6f6]/50' : 'hover:bg-white/5'}`}
                aria-label={`React with ${emoji}`}
                aria-pressed={mine?.emoji === emoji}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="mt-1 space-y-0.5 border-t border-[#262626] pt-1">
            <button type="button" onClick={() => { setReactionsOpen(true); setMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-[#dedede] hover:bg-white/5">👍 View reactions <span className="ml-auto text-xs text-[#8e8e8e]">{reactions.length}</span></button>
            <button type="button" onClick={() => { setCommentsOpen((value) => !value); setMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-[#dedede] hover:bg-white/5">💬 View comments <span className="ml-auto text-xs text-[#8e8e8e]">{comments.length}</span></button>
            {canDelete ? <button type="button" onClick={removePost} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10"><Trash2 size={14} /> Delete post</button> : null}
          </div>
        </div>
      ) : null}

      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#dedede]">{linkify(item.body)}</p>

      {commentsOpen ? (
        <div className="mt-3 space-y-2 border-t border-[#262626] pt-3">
          {comments.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2">
              <Avatar src={entry.authorPhoto} name={entry.authorName} size="xs" />
              <div className="min-w-0 flex-1 rounded-lg bg-[#1f1f1f] px-2.5 py-1.5">
                <p className="text-[11px] font-semibold text-[#dedede]">{entry.authorName}</p>
                <p className="whitespace-pre-wrap break-words text-sm text-[#c9c9c9]">{entry.text}</p>
              </div>
            </div>
          ))}
          {!comments.length ? <p className="py-2 text-center text-xs text-[#8e8e8e]">No comments yet.</p> : null}
          <form onSubmit={submit} className="flex gap-2">
            <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} placeholder="Type your comment" className="h-9 min-w-0 flex-1 rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" />
            <button type="submit" disabled={!comment.trim()} className="grid h-9 w-9 place-items-center rounded-lg bg-[#29b6f6] text-[#141414] disabled:opacity-50" aria-label="Send comment"><Send size={15} /></button>
          </form>
        </div>
      ) : null}

      {reactionsOpen ? (
        <div className="mt-3 rounded-lg border border-[#262626] bg-[#1c1c1c] p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8e8e8e]">Reactions</p>
            <button type="button" onClick={() => setReactionsOpen(false)} className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5" aria-label="Hide reactions"><X size={14} /></button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1">
            {reactionCounts.map(({ emoji, count }) => (
              <div key={emoji} className="rounded-md bg-[#222222] px-2 py-1.5 text-center">
                <span className="block text-base">{emoji}</span>
                <span className="block text-xs font-semibold text-[#dedede]">{count}</span>
              </div>
            ))}
          </div>
          {reactions.length ? (
            <div className="mt-2 space-y-1 border-t border-[#262626] pt-2">
              {reactions.map((reaction) => (
                <p key={reaction.id} className="flex items-center gap-2 py-0.5 text-sm text-[#b8b8b8]"><span>{reaction.emoji}</span><span className="truncate">{reaction.username || 'Member'}</span></p>
              ))}
            </div>
          ) : <p className="py-2 text-center text-xs text-[#8e8e8e]">No reactions yet.</p>}
        </div>
      ) : null}
    </article>
  );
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
