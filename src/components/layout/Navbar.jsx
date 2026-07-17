import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import Avatar from '../common/Avatar.jsx';
import Dropdown from '../common/Dropdown.jsx';
import Button from '../common/Button.jsx';

function titleFromPath(pathname) {
  if (pathname.includes('/chat')) return 'Public Chat';
  const last = pathname.split('/').filter(Boolean).pop() || 'Home';
  return last.replace(/-/g, ' ').replace(/\b\w/g, (item) => item.toUpperCase());
}

export default function Navbar({ onMenu }) {
  const { user } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-slate-950/68 px-4 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onMenu} className="h-10 w-10 px-0 lg:hidden" aria-label="Open menu">
          <Menu size={20} />
        </Button>
        <Link to="/app/home" className="flex items-center gap-2 lg:hidden">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500 font-black text-white">C</span>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-white">{titleFromPath(location.pathname)}</p>
        </div>
        <label className="hidden w-full max-w-sm items-center gap-2 rounded-xl border border-line bg-white/5 px-3 py-2 md:flex">
          <Search size={16} className="text-slate-500" />
          <input className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-500" placeholder="Search messages, rooms, people" />
        </label>
        <Button variant="ghost" onClick={toggleTheme} className="h-10 w-10 px-0" aria-label="Toggle dark mode">
          {darkMode ? <Moon size={18} /> : <Sun size={18} />}
        </Button>
        <Link to="/app/notifications" className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-300 transition hover:bg-white/8">
          <Bell size={18} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-400" />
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
