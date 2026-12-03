import { Bell, Gift, LayoutGrid, Mail, Menu, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { presenceStatus } from '../../lib/presence';
import Avatar from '../common/Avatar.jsx';
import Dropdown from '../common/Dropdown.jsx';
import DirectMessagesPopover from '../chat/DirectMessagesPopover.jsx';
import { notify } from '../common/Toast';
import { watchNotifications } from '../../services/notificationService';

function playNotificationSound() {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.05, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.16);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.16);
  } catch {
    // Audio is optional and can be blocked until the user interacts with the page.
  }
}

const iconButton = 'relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#b8b8b8] transition hover:bg-white/5 hover:text-[#29b6f6]';

export default function Navbar({ onMenu, onOpenDirectMessage, onOpenRooms }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const previousNotificationIds = useRef(null);
  const [privateOpen, setPrivateOpen] = useState(false);

  useEffect(() => watchNotifications(user?.uid, (notifications) => {
    const unread = notifications.filter((item) => !item.read);
    const previous = previousNotificationIds.current;
    const newItems = previous ? unread.filter((item) => !previous.has(item.id)) : [];
    if (newItems.length && user?.notificationsEnabled) {
      if (localStorage.getItem('linkenger-sound-enabled') !== 'false') playNotificationSound();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(newItems[0].title, { body: newItems[0].body });
      }
    }
    previousNotificationIds.current = new Set(notifications.map((item) => item.id));
    setUnreadCount(unread.length);
  }), [user?.uid, user?.notificationsEnabled]);

  return (
    <header className="sticky top-0 z-40 h-[52px] border-b border-[#262626] bg-[#1c1c1c] px-2 sm:px-3">
      <div className="flex h-full items-center justify-between gap-2">
        <button type="button" onClick={onMenu} className={iconButton} aria-label="Open navigation menu" title="Menu"><Menu size={21} /></button>
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
          <button type="button" onClick={() => notify.info('Gifts are coming soon.')} className={iconButton} aria-label="Gifts" title="Gifts"><Gift size={18} /></button>
          <button type="button" onClick={() => setPrivateOpen((value) => !value)} className={iconButton} aria-label="Direct messages" title="Direct messages"><Mail size={18} /></button>
          <Link to="/app/friends" className={iconButton} aria-label="Friend requests" title="Friend requests"><UserPlus size={18} /></Link>
          <Link to="/app/notifications" className={iconButton} aria-label="Notifications" title="Notifications">
            <Bell size={18} />
            {unreadCount ? <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#29b6f6] px-1 text-[9px] font-bold text-[#141414]">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
          </Link>
          <button type="button" onClick={onOpenRooms} className={iconButton} aria-label="Rooms" title="Rooms"><LayoutGrid size={18} /></button>
          <Dropdown trigger={<span className="grid h-9 w-9 place-items-center"><Avatar src={user?.photoURL} name={user?.displayName} status={presenceStatus(user)} size="sm" /></span>}>
            <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/profile">Profile</Link>
            <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/profile/edit">Edit Profile</Link>
            <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/settings">Settings</Link>
          </Dropdown>
        </div>
      </div>
      <DirectMessagesPopover open={privateOpen} onClose={() => setPrivateOpen(false)} onOpenChat={onOpenDirectMessage} />
    </header>
  );
}
