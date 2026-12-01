import { useState } from 'react';
import {
  Box,
  ChevronRight,
  Crown,
  Gamepad2,
  Gem,
  Hash,
  LogOut,
  Newspaper,
  ScrollText,
  ShoppingBag,
  Sparkles,
  Trophy,
  UsersRound,
  Wrench,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { logout } from '../../services/authService';

const navigation = [
  { label: 'Room list', to: '/app/rooms', icon: Hash },
  { label: 'Friends wall', to: '/app/friends', icon: UsersRound },
  { label: 'News', to: '/app/notifications', icon: Newspaper },
  { label: 'Game', to: '/app/private', icon: Gamepad2 },
  { label: 'Buy SVIP', icon: Gem },
  { label: 'Membership', icon: Crown },
  { label: '3D Vibes', icon: Box },
  { label: 'Username Wings', icon: Sparkles },
  { label: 'Rules', icon: ScrollText },
  { label: 'Tools', icon: Wrench, expandable: true },
  { label: 'Store', icon: ShoppingBag, expandable: true },
  { label: 'Games', icon: Gamepad2, expandable: true },
  { label: 'Leaderboards', icon: Trophy, expandable: true },
];

function MenuItem({ item, expanded, onToggle, onNavigate }) {
  const Icon = item.icon;
  const className = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#dedede] transition hover:bg-white/5 hover:text-white';
  const contents = <><Icon size={18} className="shrink-0 text-[#29b6f6]" /><span className="min-w-0 flex-1">{item.label}</span>{item.expandable ? <ChevronRight size={16} className={`text-[#8e8e8e] transition ${expanded ? 'rotate-90' : ''}`} /> : null}</>;

  if (item.expandable || !item.to) {
    return <button type="button" className={className} onClick={() => item.expandable && onToggle(item.label)} aria-expanded={item.expandable ? expanded : undefined}>{contents}</button>;
  }

  return <NavLink to={item.to} onClick={onNavigate} className={({ isActive }) => `${className} ${isActive ? 'bg-[#222222] text-white' : ''}`}>{contents}</NavLink>;
}

export default function Sidebar({ open, onNavigate }) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(null);

  async function handleLogout() {
    try {
      await logout(user?.uid);
    } catch (error) {
      console.error('Unable to log out.', error);
    }
    onNavigate();
  }

  return (
    <motion.aside
      initial={false}
      animate={{ opacity: open ? 1 : 0, y: open ? 0 : -8, scale: open ? 1 : 0.98 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      aria-hidden={!open}
      className={`fixed left-3 top-14 z-50 w-[min(19rem,calc(100vw-1.5rem))] origin-top-left rounded-xl border border-[#262626] bg-[#1c1c1c] p-2 shadow-2xl ${open ? '' : 'pointer-events-none'}`}
    >
      <div className="mb-2 flex items-center gap-3 rounded-lg border border-[#262626] bg-[#222222] p-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#29b6f6]/15 text-[#29b6f6]"><Hash size={19} /></div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8e8e8e]">Current room</p>
          <p className="truncate text-sm font-bold text-white">Main room</p>
        </div>
      </div>

      <nav className="max-h-[min(68dvh,37rem)] space-y-0.5 overflow-y-auto pr-0.5">
        {navigation.map((item) => (
          <div key={item.label}>
            <MenuItem item={item} expanded={expanded === item.label} onToggle={setExpanded} onNavigate={onNavigate} />
            {item.expandable && expanded === item.label ? (
              <div className="ml-9 border-l border-[#262626] pb-1 pl-3 text-xs text-[#8e8e8e]">
                <p className="py-1.5">Coming soon</p>
              </div>
            ) : null}
          </div>
        ))}
      </nav>

      <div className="mt-2 border-t border-[#262626] pt-2">
        <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#dedede] transition hover:bg-rose-500/10 hover:text-rose-300">
          <LogOut size={18} className="text-[#29b6f6]" />
          Logout
        </button>
      </div>
    </motion.aside>
  );
}
