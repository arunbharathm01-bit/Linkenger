import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { adminNav, mainNav } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { logout } from '../../services/authService';
import Avatar from '../common/Avatar.jsx';

function useDesktopLayout() {
  const [isDesktop, setIsDesktop] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  ));

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export default function Sidebar({ open, onNavigate }) {
  const { user, isAdmin } = useAuth();
  const items = isAdmin ? [...mainNav, ...adminNav] : mainNav;
  const isDesktop = useDesktopLayout();

  return (
    <motion.aside
      initial={false}
      animate={{ x: isDesktop || open ? 0 : -288 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-slate-950/90 p-4 backdrop-blur-xl lg:static ${!isDesktop && !open ? 'pointer-events-none' : ''}`}
    >
      <div className="mb-8 flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500 font-black text-white">C</div>
        <div>
          <p className="text-lg font-black text-white">Chatsite</p>
          <p className="text-xs text-slate-400">Real-time rooms</p>
        </div>
      </div>
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {items.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-500/18 text-brand-400' : 'text-slate-300 hover:bg-white/7 hover:text-white'}`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4">
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white/5 p-3">
          <Avatar src={user?.photoURL} name={user?.displayName} status={user?.status} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user?.displayName}</p>
            <p className="truncate text-xs text-slate-400">@{user?.username}</p>
          </div>
        </div>
        <button onClick={() => logout(user?.uid)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-rose-500/10 hover:text-rose-300">
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </motion.aside>
  );
}
