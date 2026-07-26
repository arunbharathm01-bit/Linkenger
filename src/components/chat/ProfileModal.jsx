import { useNavigate } from 'react-router-dom';
import Modal from '../common/Modal.jsx';
import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Button from '../common/Button.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { findOrCreatePrivateChat } from '../../services/chatService';
import { sendFriendRequest } from '../../services/notificationService';
import { notify } from '../common/Toast';

export default function ProfileModal({ user, open, onClose }) {
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const isSelf = user?.uid === currentUser?.uid;
  const isFriend = currentUser?.friends?.includes(user?.uid);

  async function handleMessage() {
    if (!user || !currentUser) return;
    const chatId = await findOrCreatePrivateChat(currentUser, user);
    onClose();
    navigate(`/app/private/${chatId}`);
  }

  async function handleAddFriend() {
    if (!user || !currentUser) return;
    await sendFriendRequest(currentUser, user.uid);
    notify.success('Friend request sent.');
  }

  return (
    <Modal open={open} onClose={onClose} title="Profile">
      {user ? (
        <div>
          <div className="h-28 rounded-2xl bg-gradient-to-r from-brand-500/50 to-teal-400/30" style={user.coverURL ? { backgroundImage: `url(${user.coverURL})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
          <div className="-mt-10 flex items-end gap-4 px-4">
            <Avatar src={user.photoURL} name={user.displayName} size="lg" status={user.status} />
            <div className="pb-2">
              <h3 className="text-xl font-bold text-white">{user.displayName}</h3>
              <p className="text-sm text-slate-400">@{user.username}</p>
            </div>
          </div>
          <div className="mt-5 space-y-3 text-sm text-slate-300">
            <p>{user.bio}</p>
            <div className="flex flex-wrap gap-2">
              <Badge>{user.role}</Badge>
              <Badge tone="green">{user.status}</Badge>
              {user.country ? <Badge tone="slate">{user.country}</Badge> : null}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-500">Friends</p><p className="text-lg font-bold text-white">{user.friends?.length ?? '—'}</p></div>
              <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-500">Shared Rooms</p><p className="text-lg font-bold text-white">{user.rooms?.length ?? '—'}</p></div>
            </div>
            {!isSelf ? (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button onClick={handleMessage}>Message</Button>
                {!isFriend ? <Button variant="secondary" onClick={handleAddFriend}>Add Friend</Button> : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
