import { Bell, Gift, Mail, Menu, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import DirectMessagesPopover from '../chat/DirectMessagesPopover.jsx';
import FriendRequestsPopover from './FriendRequestsPopover.jsx';
import NotificationsPopover from './NotificationsPopover.jsx';
import ProfileMenu from './ProfileMenu.jsx';
import { notify } from '../common/Toast';
import {
  acceptFriendRequest,
  clearNotifications,
  markNotificationRead,
  updateFriendRequest,
  watchFriendRequests,
  watchNotifications,
} from '../../services/notificationService';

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

export default function Navbar({ onMenu, onOpenDirectMessage }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [requests, setRequests] = useState([]);
  const [panel, setPanel] = useState(null);
  const previousNotificationIds = useRef(null);
  const controlsRef = useRef(null);
  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => watchNotifications(user?.uid, (items) => {
    const unread = items.filter((item) => !item.read);
    const previous = previousNotificationIds.current;
    const newItems = previous ? unread.filter((item) => !previous.has(item.id)) : [];
    if (newItems.length && user?.notificationsEnabled) {
      if (localStorage.getItem('linkenger-sound-enabled') !== 'false') playNotificationSound();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(newItems[0].title, { body: newItems[0].body });
      }
    }
    previousNotificationIds.current = new Set(items.map((item) => item.id));
    setNotifications(items);
  }), [user?.uid, user?.notificationsEnabled]);

  useEffect(() => watchFriendRequests(user?.uid, setRequests), [user?.uid]);

  useEffect(() => {
    if (panel !== 'notifications') return;
    notifications
      .filter((item) => !item.read)
      .forEach((item) => markNotificationRead(item.id).catch((error) => console.error('Unable to mark notification as read.', error)));
  }, [panel, notifications]);

  useEffect(() => {
    if (!panel) return undefined;
    const handlePointerDown = (event) => {
      if (!controlsRef.current?.contains(event.target)) setPanel(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPanel(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [panel]);

  function togglePanel(name) {
    setPanel((current) => (current === name ? null : name));
  }

  async function handleRespond(request, status) {
    try {
      if (status === 'accepted') await acceptFriendRequest(request);
      else await updateFriendRequest(request.id, 'rejected');
      notify.success(status === 'accepted' ? 'Friend request accepted.' : 'Friend request declined.');
    } catch (error) {
      notify.error(error.message || 'Unable to update the friend request.');
    }
  }

  async function handleClearNotifications() {
    try {
      await clearNotifications(notifications);
      setPanel(null);
      notify.success('Notifications cleared.');
    } catch (error) {
      notify.error(error.message || 'Unable to clear notifications.');
    }
  }

  function handleNavigateNotification(item) {
    markNotificationRead(item.id).catch((error) => console.error('Unable to mark notification as read.', error));
    setPanel(null);
    if (item.type === 'friend-request') navigate('/app/friends');
    else if (item.type === 'admin-report') navigate('/app/admin/reports');
  }

  return (
    <header className="sticky top-0 z-40 h-[52px] border-b border-[#262626] bg-[#1c1c1c] px-2 sm:px-3">
      <div className="flex h-full items-center justify-between gap-2">
        <button type="button" onClick={onMenu} className={iconButton} aria-label="Open navigation menu" title="Menu"><Menu size={21} /></button>
        <div ref={controlsRef} className="flex min-w-0 items-center gap-0.5 sm:gap-1">
          <button type="button" onClick={() => notify.info('Gifts are coming soon.')} className={iconButton} aria-label="Gifts" title="Gifts"><Gift size={18} /></button>
          <div className="relative">
            <button type="button" onClick={() => togglePanel('private')} className={iconButton} aria-label="Direct messages" title="Direct messages"><Mail size={18} /></button>
            <DirectMessagesPopover open={panel === 'private'} onClose={() => setPanel(null)} onOpenChat={onOpenDirectMessage} />
          </div>
          <div className="relative">
            <button type="button" onClick={() => togglePanel('requests')} className={iconButton} aria-label="Friend requests" title="Friend requests"><UserPlus size={18} /></button>
            <FriendRequestsPopover open={panel === 'requests'} requests={requests} onRespond={handleRespond} />
          </div>
          <div className="relative">
            <button type="button" onClick={() => togglePanel('notifications')} className={iconButton} aria-label="Notifications" title="Notifications">
              <Bell size={18} />
              {unreadCount ? <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#29b6f6] px-1 text-[9px] font-bold text-[#141414]">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
            </button>
            <NotificationsPopover
              open={panel === 'notifications'}
              notifications={notifications}
              requests={requests}
              onClose={() => setPanel(null)}
              onNavigate={handleNavigateNotification}
              onClear={handleClearNotifications}
            />
          </div>
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
