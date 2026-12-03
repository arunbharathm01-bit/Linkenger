import { Flag, Gift, Menu as MenuIcon, MessageCircle, Share2, Star, ThumbsUp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Modal from '../common/Modal.jsx';
import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Button from '../common/Button.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { findOrCreatePrivateChat } from '../../services/chatService';
import { sendFriendRequest } from '../../services/notificationService';
import { createUserReport } from '../../services/moderationService';
import { levelFromXp } from '../../services/progressService';
import { setProfileLike, setUserIgnored, watchIgnoredUsers, watchProfileLikes } from '../../services/userService';
import { isUserOnline, presenceStatus } from '../../lib/presence';
import { notify } from '../common/Toast';

const tabs = ['Info', 'About me', 'Friends', 'Gifts'];

function formatDate(value) {
  const date = value?.toDate?.();
  return date ? `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}` : '—';
}

export default function ProfileModal({ user, open, onClose, onOpenPrivate }) {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('Info');
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [ignoredIds, setIgnoredIds] = useState([]);
  const [likes, setLikes] = useState([]);
  const isSelf = user?.uid === currentUser?.uid;
  const isFriend = currentUser?.friends?.includes(user?.uid);
  const isIgnored = Boolean(user?.uid && ignoredIds.includes(user.uid));
  const level = user?.level ?? levelFromXp(user?.xp);
  const likesCount = likes.length;
  const hasLiked = Boolean(currentUser?.uid && likes.some((item) => (item.uid || item.id) === currentUser.uid));

  useEffect(() => watchIgnoredUsers(currentUser?.uid, setIgnoredIds, (error) => {
    console.error('Unable to load ignored members.', error);
  }), [currentUser?.uid]);

  useEffect(() => {
    if (!open || !user?.uid) return undefined;
    return watchProfileLikes(user.uid, setLikes, (error) => {
      console.error('Unable to load profile likes.', error);
    });
  }, [open, user?.uid]);

  useEffect(() => {
    if (!open) {
      setMenuOpen(false);
      setReportOpen(false);
    }
  }, [open]);

  const infoRows = useMemo(() => [
    ['Age', user?.age || '—'],
    ['Gender', user?.gender || '—'],
    ['Language', user?.language || '—'],
    ['Member since', formatDate(user?.createdAt)],
    ['Current room', user?.currentRoom || 'Main room'],
    ['Last seen', isUserOnline(user) ? 'Online now' : formatDate(user?.lastSeen)],
  ], [user]);

  async function handlePrivate() {
    if (!user || !currentUser || isIgnored) return;
    try {
      const chatId = await findOrCreatePrivateChat(currentUser, user);
      onOpenPrivate?.({ chatId, contact: user });
      onClose();
    } catch (error) {
      console.error('Unable to open a private conversation.', error);
      notify.error(error.message || 'Private chat is unavailable.');
    }
  }

  async function handleAddFriend() {
    if (!user || !currentUser) return;
    try {
      await sendFriendRequest(currentUser, user.uid);
      notify.success('Friend request sent.');
    } catch (error) {
      notify.error(error.message || 'Unable to send a friend request.');
    }
  }

  async function handleIgnore() {
    if (!currentUser?.uid || !user?.uid) return;
    try {
      await setUserIgnored(currentUser.uid, user.uid, !isIgnored);
      notify.success(isIgnored ? 'Member restored.' : 'Member ignored.');
      setMenuOpen(false);
    } catch (error) {
      console.error('Unable to update ignore state.', error);
      notify.error(error.message || 'Unable to update ignore state.');
    }
  }

  async function handleReport(event) {
    event.preventDefault();
    try {
      await createUserReport({ reporterId: currentUser?.uid, targetUid: user?.uid, reason: reportReason, details: reportDetails });
      setReportOpen(false);
      setReportDetails('');
      notify.success('Report sent to the admin team.');
    } catch (error) {
      notify.error(error.message || 'Unable to send this report.');
    }
  }

  async function handleLike() {
    if (!currentUser?.uid || !user?.uid || isSelf) return;
    try {
      await setProfileLike(user.uid, currentUser.uid, !hasLiked);
    } catch (error) {
      console.error('Unable to update this like.', error);
      notify.error(error.message || 'Unable to update this like.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Profile"
      hideClose
      headerActions={(
        <>
          {!isSelf ? <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-white" onClick={() => setReportOpen(true)} aria-label="Report member"><Flag size={16} /></button> : null}
          {!isSelf ? <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-white" onClick={() => setMenuOpen(true)} aria-label="Profile actions"><MenuIcon size={17} /></button> : null}
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-white" onClick={onClose} aria-label="Close profile"><X size={17} /></button>
        </>
      )}
    >
      {user ? (
        <div className="relative -mx-1 -mt-1">
          <div className="h-[150px] rounded-xl bg-gradient-to-r from-[#29b6f6]/35 via-[#222222] to-[#1c1c1c]" style={user.coverURL ? { backgroundImage: `linear-gradient(rgba(20,20,20,.15), rgba(20,20,20,.45)), url(${user.coverURL})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
          <div className="-mt-10 flex items-end gap-3 px-4">
            <Avatar src={user.photoURL} name={user.displayName || user.username} size="xl" status={presenceStatus(user)} className="rounded-2xl ring-4 ring-[#1c1c1c]" />
            <div className="min-w-0 pb-1"><div className="flex items-center gap-2"><h3 className="truncate text-xl font-bold text-white">{user.displayName || user.username}</h3><Badge>{user.role || 'member'}</Badge></div><p className="truncate text-sm text-[#8e8e8e]">@{user.username || 'member'}</p></div>
          </div>
          <div className="mt-4 flex items-center gap-2 px-4"><span className="inline-flex items-center gap-1 rounded-full bg-[#222222] px-3 py-1 text-xs font-semibold text-[#dedede]"><Star size={13} className="text-[#29b6f6]" /> Lv {level}</span><button type="button" onClick={handleLike} disabled={isSelf || !currentUser?.uid} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${hasLiked ? 'bg-[#29b6f6] text-[#141414]' : 'bg-[#222222] text-[#dedede] hover:bg-[#2a2a2a]'} disabled:cursor-not-allowed disabled:opacity-60`} aria-pressed={hasLiked} aria-label={isSelf ? 'You cannot like your own profile' : hasLiked ? 'Remove like' : 'Like this profile'}><ThumbsUp size={13} /> {likesCount}</button></div>
          <div className="mt-4 flex border-b border-[#262626] px-2">{tabs.map((tab) => <button type="button" key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-2.5 py-2 text-xs font-semibold ${activeTab === tab ? 'border-[#29b6f6] text-[#29b6f6]' : 'border-transparent text-[#8e8e8e]'}`}>{tab}</button>)}</div>
          <div className="space-y-3 px-4 py-4 text-sm text-[#dedede]">
            {activeTab === 'Info' ? <div className="grid grid-cols-2 gap-x-4 gap-y-2">{infoRows.map(([label, value]) => <div key={label} className="border-b border-[#262626] py-1.5"><p className="text-[11px] text-[#8e8e8e]">{label}</p><p className="truncate">{value}</p></div>)}</div> : null}
            {activeTab === 'About me' ? <p className="min-h-20 whitespace-pre-wrap text-[#b8b8b8]">{user.bio || 'No introduction yet.'}</p> : null}
            {activeTab === 'Friends' ? <p className="min-h-20 text-[#8e8e8e]">Friends are visible to the member and their connections.</p> : null}
            {activeTab === 'Gifts' ? <p className="min-h-20 text-[#8e8e8e]">No gifts to show yet.</p> : null}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[#262626] px-4 py-3 text-xs text-[#8e8e8e]"><span className="rounded-md bg-[#222222] px-2 py-1">Early member</span><span className="rounded-md bg-[#222222] px-2 py-1">Community badge</span><span className="rounded-md bg-[#222222] px-2 py-1">Friendly</span></div>
        </div>
      ) : null}

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Member actions">
        <div className="mb-4 flex items-center gap-3"><Avatar src={user?.photoURL} name={user?.displayName || user?.username} size="sm" /><span className="font-semibold text-white">{user?.displayName || user?.username}</span></div>
        <div className="space-y-2">
          <button type="button" disabled={isIgnored} onClick={handlePrivate} className="flex w-full items-center gap-3 rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"><MessageCircle size={17} className="text-[#29b6f6]" />Private {isIgnored ? '(ignored)' : ''}</button>
          {!isFriend ? <button type="button" onClick={handleAddFriend} className="w-full rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-white">Add friend</button> : null}
          <button type="button" onClick={() => notify.info('Send gift is coming soon')} className="flex w-full items-center justify-between rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-white"><span className="flex items-center gap-3"><Gift size={17} className="text-[#29b6f6]" />Send gift</span><span className="text-xs text-[#8e8e8e]">Coming soon</span></button>
          <button type="button" onClick={() => notify.info('Share wallet is coming soon')} className="flex w-full items-center justify-between rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-white"><span className="flex items-center gap-3"><Share2 size={17} className="text-[#29b6f6]" />Share wallet</span><span className="text-xs text-[#8e8e8e]">Coming soon</span></button>
          <button type="button" onClick={handleIgnore} className="flex w-full items-center gap-3 rounded-lg bg-[#262626] px-3 py-3 text-left text-sm text-rose-300">🚫 {isIgnored ? 'Unignore' : 'Ignore'}</button>
        </div>
      </Modal>
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report member">
        <form onSubmit={handleReport} className="space-y-3">
          <label className="block text-sm text-[#dedede]">Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-white outline-none focus:border-[#29b6f6]"><option>Harassment</option><option>Spam</option><option>Impersonation</option><option>Unsafe content</option><option>Other</option></select></label>
          <label className="block text-sm text-[#dedede]">Optional note<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} className="mt-1.5 min-h-24 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-white outline-none focus:border-[#29b6f6]" /></label>
          <Button type="submit" className="w-full">Send report</Button>
        </form>
      </Modal>
    </Modal>
  );
}
