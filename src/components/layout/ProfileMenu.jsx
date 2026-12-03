import { ChevronRight, Download, LogOut, Pencil, Settings, Star, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { presenceStatus } from '../../lib/presence';
import { logout } from '../../services/authService';
import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Dropdown from '../common/Dropdown.jsx';
import Modal from '../common/Modal.jsx';
import ProfileModal from '../chat/ProfileModal.jsx';
import LevelInfoModal from '../profile/LevelInfoModal.jsx';
import { notify } from '../common/Toast';

const itemClass = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#dedede] transition hover:bg-white/5 hover:text-white';

export default function ProfileMenu() {
  const { user } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const status = presenceStatus(user);

  useEffect(() => {
    const handlePrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function handleInstall() {
    if (installPrompt?.prompt) {
      try {
        await installPrompt.prompt();
        setInstallPrompt(null);
        notify.success('Install prompt opened.');
        return;
      } catch (error) {
        console.error('Unable to open the install prompt.', error);
      }
    }
    notify.info('Use your browser menu → “Add to Home screen” (Chrome) or Share → “Add to Home Screen” (Safari).');
  }

  async function handleLogout() {
    try {
      await logout(user?.uid);
    } catch (error) {
      console.error('Unable to log out.', error);
      notify.error('Unable to log out right now.');
    }
  }

  return (
    <>
      <Dropdown
        trigger={<span className="grid h-9 w-9 place-items-center"><Avatar src={user?.photoURL} name={user?.displayName} status={status} size="sm" /></span>}
        panelClassName="w-[min(18rem,calc(100vw-1rem))]"
      >
        <button type="button" onClick={() => setProfileOpen(true)} className="mb-2 flex w-full items-center gap-3 rounded-xl border border-[#262626] bg-[#1f1f1f] p-2.5 text-left transition hover:border-[#29b6f6]/40">
          <Avatar src={user?.photoURL} name={user?.displayName || user?.username} status={status} size="md" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-bold text-white">{user?.username || user?.displayName || 'Member'}</span>
              <Badge tone={['admin', 'superadmin', 'owner'].includes(user?.role) ? 'amber' : 'blue'}>{user?.role || 'member'}</Badge>
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8e8e8e]">
              <span className={`h-1.5 w-1.5 rounded-full ${status === 'online' ? 'bg-emerald-400' : status === 'away' ? 'bg-amber-400' : status === 'busy' ? 'bg-rose-400' : 'bg-slate-500'}`} />
              {status === 'online' ? 'Online' : status === 'away' ? 'Away' : status === 'busy' ? 'Busy' : 'Offline'}
            </span>
          </span>
          <ChevronRight size={15} className="text-[#8e8e8e]" />
        </button>

        <div className="space-y-0.5">
          <button type="button" onClick={() => setLevelOpen(true)} className={itemClass}><Star size={17} className="text-[#29b6f6]" />Level info</button>
          <button type="button" onClick={() => setWalletOpen(true)} className={`${itemClass} justify-between`}><span className="flex items-center gap-3"><Wallet size={17} className="text-[#29b6f6]" />Wallet</span><ChevronRight size={15} className="text-[#8e8e8e]" /></button>
          <Link to="/app/profile/edit" className={itemClass}><Pencil size={17} className="text-[#29b6f6]" />Edit profile</Link>
          <Link to="/app/settings" className={itemClass}><Settings size={17} className="text-[#29b6f6]" />Settings</Link>
          <button type="button" onClick={handleInstall} className={itemClass}><Download size={17} className="text-[#29b6f6]" />Add to home screen</button>
          <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-300 transition hover:bg-rose-500/10"><LogOut size={17} className="text-rose-300" />Logout</button>
        </div>
      </Dropdown>

      <ProfileModal open={profileOpen} user={user} onClose={() => setProfileOpen(false)} />
      <LevelInfoModal open={levelOpen} onClose={() => setLevelOpen(false)} user={user} />
      <Modal open={walletOpen} onClose={() => setWalletOpen(false)} title="Wallet">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#262626] bg-[#1c1c1c] p-4 text-center">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#8e8e8e]">Diamonds</p>
              <p className="mt-1 text-2xl font-black text-[#29b6f6]">◆ {user?.diamonds || 0}</p>
            </div>
            <div className="rounded-xl border border-[#262626] bg-[#1c1c1c] p-4 text-center">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#8e8e8e]">Gold</p>
              <p className="mt-1 text-2xl font-black text-amber-300">● {user?.gold || 0}</p>
            </div>
          </div>
          <p className="rounded-xl border border-[#262626] bg-[#1c1c1c] px-3 py-2.5 text-xs leading-5 text-[#8e8e8e]">Stay active while online to earn +1 diamond and +10 gold every minute. Rewards pause automatically when you go offline or become inactive.</p>
        </div>
      </Modal>
    </>
  );
}
