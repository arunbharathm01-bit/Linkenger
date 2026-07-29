import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import Avatar from '../common/Avatar.jsx';
import Dropdown from '../common/Dropdown.jsx';
import Button from '../common/Button.jsx';
import BrandLogo from '../common/BrandLogo.jsx';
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

function titleFromPath(pathname) {
  if (pathname.includes('/chat')) return 'Main Chat';
  const last = pathname.split('/').filter(Boolean).pop() || 'Home';
  return last.replace(/-/g, ' ').replace(/\b\w/g, (item) => item.toUpperCase());
}

export default function Navbar({ onMenu }) {
  const { user } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const previousNotificationIds = useRef(null);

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
    <header className="sticky top-0 z-30 border-b border-line bg-slate-950/68 px-4 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onMenu} className="h-10 w-10 px-0 lg:hidden" aria-label="Open menu">
          <Menu size={20} />
        </Button>
        <Link to="/app/home" className="flex items-center gap-2 lg:hidden">
          <BrandLogo compact />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-white">{titleFromPath(location.pathname)}</p>
        </div>
        <label className="hidden w-full max-w-sm items-center gap-2 rounded-xl border border-line bg-white/5 px-3 py-2 md:flex">
          <Search size={18} className="text-slate-500" />
          <input className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-500" placeholder="Search messages, rooms, people" />
        </label>
        <Button variant="ghost" onClick={toggleTheme} className="h-10 w-10 px-0" aria-label="Toggle dark mode">
          {darkMode ? <Moon size={20} /> : <Sun size={20} />}
        </Button>
        <Link to="/app/notifications" className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-300 transition hover:bg-white/8">
          <Bell size={20} />
          {unreadCount ? <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
        </Link>
        <Dropdown
          trigger={<Avatar src={user?.photoURL} name={user?.displayName} status={user?.status} />}
        >
          <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/profile">Profile</Link>
          <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/profile/edit">Edit Profile</Link>
          <Link className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/8" to="/app/settings">Settings</Link>
        </Dropdown>
      </div>
    </header>
  );
}
