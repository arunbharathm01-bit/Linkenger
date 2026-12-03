import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Image, Search, ShieldCheck, UsersRound, X } from 'lucide-react';
import Avatar from '../common/Avatar.jsx';
import { isUserOnline, presenceStatus } from '../../lib/presence';

const filters = [
  { id: 'all', label: 'All Users', icon: UsersRound },
  { id: 'friends', label: 'Friends', icon: UsersRound },
  { id: 'staff', label: 'Staff / VIP', icon: ShieldCheck },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'media', label: 'Media', icon: Image },
];

function groupFor(user) {
  if (user.role === 'admin' || user.role === 'superadmin') return 'Superadmin';
  if (user.isVip || ['vip', 'svip'].includes(user.role)) return 'VIP';
  return 'Members';
}

function genderSymbol(user) {
  if (user.gender === 'male') return '♂';
  if (user.gender === 'female') return '♀';
  return '○';
}

function rankLabel(user) {
  const group = groupFor(user);
  return group === 'Members' ? 'Member' : group;
}

function RoleGroup({ label, users, onSelect, offline = false }) {
  if (!users.length) return null;
  return (
    <section className={offline ? 'mt-2 mb-5 border-t border-[#262626] pt-4' : 'mb-5'}>
      <div className={`mb-2 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] ${offline ? 'border-[#2b2b2b] bg-[#1f1f1f] text-[#8e8e8e]' : 'border-[#313131] bg-gradient-to-r from-[#222222] via-[#29323a] to-[#222222] text-[#e8e8e8]'}`}>
        {offline ? <span className="flex-1 text-center">{label}</span> : <><Crown size={14} className="text-[#29b6f6]" /><span className="flex-1 text-center">{label}</span><Crown size={14} className="text-[#29b6f6]" /></>}
      </div>
      <div className="space-y-1">
        {users.map((user) => (
          <button key={user.uid || user.id} type="button" onClick={() => onSelect(user)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-white/5 ${offline ? 'opacity-70' : ''}`}>
            <span className="w-3 shrink-0 text-sm text-[#8e8e8e]">{genderSymbol(user)}</span>
            <Avatar src={user.photoURL} name={user.displayName} status={offline ? 'offline' : presenceStatus(user)} size="sm" />
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm font-semibold ${offline ? 'text-[#9a9a9a]' : 'text-[#ededed]'}`}>{user.displayName || user.username}</span>
              <span className={`block truncate text-xs ${offline ? 'text-[#6f6f6f]' : 'text-[#8e8e8e]'}`}>{user.bio || 'Linkenger member'}</span>
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${offline ? 'border-[#333333] bg-[#222222] text-[#8e8e8e]' : 'border-[#29b6f6]/30 bg-[#29b6f6]/10 text-[#29b6f6]'}`}>{offline ? 'Offline' : rankLabel(user)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function OnlineUsers({ open, onClose, users = [], currentUser, onSelect }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [open]);

  const { onlineUsers, offlineUsers } = useMemo(() => {
    const visible = users.filter((user) => {
      if (activeFilter === 'friends' && !currentUser?.friends?.includes(user.uid)) return false;
      if (activeFilter === 'staff' && groupFor(user) === 'Members') return false;
      if (activeFilter === 'media' && !user.photoURL) return false;
      if (query && !`${user.displayName} ${user.username} ${user.bio}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
    return {
      onlineUsers: visible.filter((user) => isUserOnline(user, now)),
      offlineUsers: visible.filter((user) => !isUserOnline(user, now)),
    };
  }, [activeFilter, currentUser?.friends, now, query, users]);

  function chooseFilter(filterId) {
    setActiveFilter(filterId === 'search' ? 'all' : filterId);
    if (filterId === 'search') requestAnimationFrame(() => document.getElementById('online-user-search')?.focus());
  }

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.button type="button" aria-label="Close online users" className="fixed inset-0 z-50 bg-black/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside className="fixed inset-y-0 right-0 z-[60] flex w-[min(22rem,100vw)] flex-col border-l border-[#262626] bg-[#181818]" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', ease: 'easeOut', duration: 0.2 }} aria-label="Online users">
            <div className="border-b border-[#262626] p-3">
              <div className="mb-3 flex items-center gap-2">
                <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-[#b8b8b8] hover:bg-white/5 hover:text-white" aria-label="Close online users"><X size={20} /></button>
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  {filters.map(({ id, label, icon: Icon }) => (
                    <button key={id} type="button" onClick={() => chooseFilter(id)} className={`grid h-8 w-8 place-items-center rounded-full transition ${activeFilter === id ? 'bg-[#29b6f6]/15 text-[#29b6f6]' : 'text-[#8e8e8e] hover:bg-white/5 hover:text-white'}`} aria-label={label} title={label}><Icon size={16} /></button>
                  ))}
                </div>
                <span className="rounded-full bg-[#29b6f6] px-2.5 py-1 text-xs font-bold text-[#141414]">Online {onlineUsers.length}</span>
              </div>
              <input id="online-user-search" className="h-9 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-[#ededed] outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people" />
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <RoleGroup label="Superadmin" users={onlineUsers.filter((user) => groupFor(user) === 'Superadmin')} onSelect={(user) => { onSelect(user); onClose(); }} />
              <RoleGroup label="VIP" users={onlineUsers.filter((user) => groupFor(user) === 'VIP')} onSelect={(user) => { onSelect(user); onClose(); }} />
              <RoleGroup label="Members" users={onlineUsers.filter((user) => groupFor(user) === 'Members')} onSelect={(user) => { onSelect(user); onClose(); }} />
              <RoleGroup label="Offline" users={offlineUsers} onSelect={(user) => { onSelect(user); onClose(); }} offline />
              {!onlineUsers.length && !offlineUsers.length ? <p className="py-10 text-center text-sm text-[#8e8e8e]">No users match this filter.</p> : null}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
