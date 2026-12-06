import {
  Camera,
  ChevronRight,
  Eye,
  FileText,
  Globe2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Moon,
  Palette,
  Pencil,
  ShieldOff,
  SlidersHorizontal,
  Smile,
  Star,
  ThumbsUp,
  Trash2,
  Type,
  UserRound,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { changeEmail, deleteAccount, logout, resetPassword } from '../../services/authService';
import { levelFromXp } from '../../services/progressService';
import { uploadAvatar } from '../../services/storageService';
import { fetchUsersByIds, setUserIgnored, updateProfile, watchIgnoredUsers, watchProfileLikes } from '../../services/userService';
import Avatar from '../common/Avatar.jsx';
import Badge from '../common/Badge.jsx';
import Modal from '../common/Modal.jsx';
import { notify } from '../common/Toast';
import ProfileModal from '../chat/ProfileModal.jsx';

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/*';

const optionRow = 'flex w-full items-center gap-3 rounded-xl bg-[#1f1f1f] px-3 py-3 text-left text-sm font-medium text-[#dedede] transition hover:bg-[#262626] hover:text-white';

const accountOptions = [
  { key: 'info', label: 'Edit info', icon: Pencil },
  { key: 'about', label: 'Edit about me', icon: FileText },
  { key: 'username', label: 'Edit username', icon: UserRound },
  { key: 'mood', label: 'Edit mood', icon: Smile },
  { key: 'usernameColor', label: 'Username color', icon: Palette },
  { key: 'textColor', label: 'Text color', icon: Type },
  { key: 'sounds', label: 'Sounds', icon: Volume2 },
  { key: 'theme', label: 'Theme settings', icon: Moon },
];

const moreOptions = [
  { key: 'friends', label: 'Manage friends', icon: Users },
  { key: 'ignores', label: 'Manage ignores', icon: ShieldOff },
  { key: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
  { key: 'privacy', label: 'Privacy settings', icon: Lock },
  { key: 'locale', label: 'Language/Location', icon: Globe2 },
  { key: 'email', label: 'Edit email', icon: Mail },
  { key: 'password', label: 'Change password', icon: KeyRound },
  { key: 'logout', label: 'Logout options', icon: LogOut },
  { key: 'delete', label: 'Delete account', icon: Trash2, danger: true },
];

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-[#29b6f6]' : 'bg-[#3a3a3a]'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

function Section({ title, onBack, children }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className="grid h-8 w-8 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-white" aria-label="Back"><ChevronRight size={18} className="rotate-180" /></button>
        <h3 className="text-sm font-bold text-white">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export default function EditProfileModal({ open, onClose, user }) {
  const { user: authUser } = useAuth();
  const profile = user || authUser;
  const navigate = useNavigate();
  const { darkMode, setDarkMode } = useTheme();
  const [activeTab, setActiveTab] = useState('Account');
  const [section, setSection] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [likes, setLikes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [language, setLanguage] = useState('English');
  const [mood, setMood] = useState('');
  const [usernameColor, setUsernameColor] = useState('#29b6f6');
  const [textColor, setTextColor] = useState('#dedede');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [email, setEmail] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [ignoredIds, setIgnoredIds] = useState([]);
  const [ignoredUsers, setIgnoredUsers] = useState([]);

  const uid = profile?.uid;
  const level = profile?.level ?? levelFromXp(profile?.xp);
  const elevatedRole = profile?.role && profile.role !== 'user';

  useEffect(() => {
    if (!open) {
      setActiveTab('Account');
      setSection(null);
      setPreviewOpen(false);
      setUsernameError('');
      setDeleteConfirm(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !uid) return;
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setCountry(profile.country || '');
    setEmail(profile.email || '');
    setMood(localStorage.getItem(`linkenger-mood-${uid}`) || '');
    setUsernameColor(localStorage.getItem(`linkenger-username-color-${uid}`) || '#29b6f6');
    setTextColor(localStorage.getItem(`linkenger-text-color-${uid}`) || '#dedede');
    setSoundEnabled(localStorage.getItem('linkenger-sound-enabled') !== 'false');
    setLanguage(localStorage.getItem('linkenger-language') || 'English');
  }, [open, uid, profile?.username, profile?.bio, profile?.country, profile?.email]);

  useEffect(() => {
    if (!open || !uid) return undefined;
    return watchProfileLikes(uid, setLikes, (error) => console.error('Unable to load profile likes.', error));
  }, [open, uid]);

  useEffect(() => {
    if (!open || section !== 'ignores' || !uid) return undefined;
    return watchIgnoredUsers(uid, setIgnoredIds, (error) => console.error('Unable to load ignored members.', error));
  }, [open, section, uid]);

  useEffect(() => {
    if (!ignoredIds.length) {
      setIgnoredUsers([]);
      return;
    }
    fetchUsersByIds(ignoredIds)
      .then(setIgnoredUsers)
      .catch((error) => console.error('Unable to load ignored member profiles.', error));
  }, [ignoredIds]);

  useEffect(() => {
    if (section !== 'ignores') setIgnoredIds([]);
  }, [section]);

  async function saveUpdates(data, message) {
    if (!uid) return false;
    setBusy(true);
    try {
      await updateProfile(uid, data);
      notify.success(message);
      setSection(null);
      return true;
    } catch (error) {
      notify.error(error.message || 'Unable to save changes.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveUsername(event) {
    event.preventDefault();
    if (!uid) return;
    setUsernameError('');
    setBusy(true);
    try {
      await updateProfile(uid, { username });
      notify.success('Username updated.');
      setSection(null);
    } catch (error) {
      if (error?.message === 'Username is already taken!') setUsernameError('Username is already taken!');
      else notify.error(error.message || 'Unable to update username.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !uid) return;
    if (!file.type?.startsWith('image/')) {
      notify.error('Please select an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify.error('Profile photos must be 5 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const photoURL = await uploadAvatar(uid, file);
      await updateProfile(uid, { photoURL });
      notify.success('Profile photo updated.');
    } catch (error) {
      notify.error(error.message || 'Unable to update the profile photo.');
    } finally {
      setBusy(false);
    }
  }

  function savePreference(key, value, message) {
    try {
      localStorage.setItem(key, value);
      notify.success(message);
      setSection(null);
    } catch {
      notify.error('Unable to save this preference.');
    }
  }

  async function saveLocale(event) {
    event.preventDefault();
    localStorage.setItem('linkenger-language', language);
    await saveUpdates({ country }, 'Language and location updated.');
  }

  async function saveEmail(event) {
    event.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      await changeEmail(email.trim());
      notify.success('Email updated.');
      setSection(null);
    } catch (error) {
      notify.error(error.message || 'Unable to update email. Sign in again and retry.');
    } finally {
      setBusy(false);
    }
  }

  async function sendPasswordReset() {
    if (!profile?.email) {
      notify.error('This account does not have an email address.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(profile.email);
      notify.success('Password reset email sent.');
      setSection(null);
    } catch (error) {
      notify.error(error.message || 'Unable to send the password reset email.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await logout(uid);
      onClose();
      navigate('/login', { replace: true });
    } catch (error) {
      notify.error(error.message || 'Unable to log out right now.');
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteAccount();
      onClose();
      navigate('/login', { replace: true });
    } catch (error) {
      notify.error(error.message || 'Unable to delete this account. Sign in again and retry.');
    } finally {
      setBusy(false);
    }
  }

  async function unignore(targetUid) {
    try {
      await setUserIgnored(uid, targetUid, false);
      notify.success('Member restored.');
    } catch (error) {
      notify.error(error.message || 'Unable to restore this member.');
    }
  }

  function openSection(key) {
    setUsernameError('');
    setDeleteConfirm(false);
    if (key === 'friends') {
      onClose();
      navigate('/app/friends');
      return;
    }
    if (key === 'preferences' || key === 'privacy') {
      onClose();
      navigate('/app/settings');
      return;
    }
    setSection(key);
  }

  function renderSection() {
    if (section === 'info') {
      return (
        <Section title="Edit info" onBack={() => setSection(null)}>
          <form onSubmit={(event) => { event.preventDefault(); saveUpdates({ country }, 'Profile info updated.'); }} className="space-y-3">
            <label className="block space-y-1.5"><span className="text-xs font-medium text-[#b8b8b8]">Country</span><input className="field" value={country} maxLength={60} onChange={(event) => setCountry(event.target.value)} placeholder="Your country" /></label>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Saving…' : 'Save info'}</button>
          </form>
        </Section>
      );
    }
    if (section === 'about') {
      return (
        <Section title="Edit about me" onBack={() => setSection(null)}>
          <form onSubmit={(event) => { event.preventDefault(); saveUpdates({ bio }, 'About me updated.'); }} className="space-y-3">
            <textarea className="field min-h-32" value={bio} maxLength={220} onChange={(event) => setBio(event.target.value)} placeholder="Tell people a little about yourself" />
            <p className="text-right text-[11px] text-[#8e8e8e]">{bio.length}/220</p>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Saving…' : 'Save about me'}</button>
          </form>
        </Section>
      );
    }
    if (section === 'username') {
      return (
        <Section title="Edit username" onBack={() => setSection(null)}>
          <form onSubmit={saveUsername} className="space-y-3">
            <label className="block space-y-1.5"><span className="text-xs font-medium text-[#b8b8b8]">Username</span><input className="field" value={username} maxLength={18} onChange={(event) => setUsername(event.target.value.toLowerCase())} placeholder="username" /></label>
            {usernameError ? <p className="text-xs font-semibold text-rose-300">{usernameError}</p> : null}
            <p className="text-[11px] text-[#8e8e8e]">2–18 lowercase letters, numbers, or underscores. Your display name updates with it.</p>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Saving…' : 'Save username'}</button>
          </form>
        </Section>
      );
    }
    if (section === 'mood') {
      return (
        <Section title="Edit mood" onBack={() => setSection(null)}>
          <form onSubmit={(event) => { event.preventDefault(); savePreference(`linkenger-mood-${uid}`, mood, 'Mood updated.'); }} className="space-y-3">
            <input className="field" value={mood} maxLength={60} onChange={(event) => setMood(event.target.value)} placeholder="How are you feeling?" />
            <button type="submit" className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7]">Save mood</button>
          </form>
        </Section>
      );
    }
    if (section === 'usernameColor' || section === 'textColor') {
      const isUsername = section === 'usernameColor';
      const value = isUsername ? usernameColor : textColor;
      const setValue = isUsername ? setUsernameColor : setTextColor;
      return (
        <Section title={isUsername ? 'Username color' : 'Text color'} onBack={() => setSection(null)}>
          <div className="space-y-3">
            <input type="color" value={value} onChange={(event) => setValue(event.target.value)} className="h-14 w-full cursor-pointer rounded-xl border border-[#3a3a3a] bg-[#1f1f1f] p-1" aria-label={isUsername ? 'Username color' : 'Text color'} />
            <p className="rounded-xl bg-[#1f1f1f] px-3 py-3 text-sm" style={{ color: isUsername ? usernameColor : textColor }}>{isUsername ? (profile?.username || 'username') : 'Preview your chat text color.'}</p>
            <button type="button" onClick={() => savePreference(`linkenger-${isUsername ? 'username' : 'text'}-color-${uid}`, value, isUsername ? 'Username color saved.' : 'Text color saved.')} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7]">Save color</button>
          </div>
        </Section>
      );
    }
    if (section === 'sounds') {
      return (
        <Section title="Sounds" onBack={() => setSection(null)}>
          <div className="flex items-center justify-between gap-4 rounded-xl bg-[#1f1f1f] px-3 py-3">
            <span><span className="block text-sm font-medium text-[#dedede]">Notification sounds</span><span className="mt-0.5 block text-xs text-[#8e8e8e]">Play a sound for new activity.</span></span>
            <Toggle checked={soundEnabled} label="Notification sounds" onChange={(next) => { setSoundEnabled(next); localStorage.setItem('linkenger-sound-enabled', String(next)); notify.success(next ? 'Sounds enabled.' : 'Sounds muted.'); }} />
          </div>
        </Section>
      );
    }
    if (section === 'theme') {
      return (
        <Section title="Theme settings" onBack={() => setSection(null)}>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setDarkMode(true); notify.success('Dark theme selected.'); }} className={`rounded-xl border px-3 py-4 text-sm font-semibold transition ${darkMode ? 'border-[#29b6f6] bg-[#29b6f6]/10 text-[#29b6f6]' : 'border-[#2f2f2f] bg-[#1f1f1f] text-[#dedede]'}`}>Dark</button>
            <button type="button" onClick={() => { setDarkMode(false); notify.success('Light theme selected.'); }} className={`rounded-xl border px-3 py-4 text-sm font-semibold transition ${!darkMode ? 'border-[#29b6f6] bg-[#29b6f6]/10 text-[#29b6f6]' : 'border-[#2f2f2f] bg-[#1f1f1f] text-[#dedede]'}`}>Light</button>
          </div>
        </Section>
      );
    }
    if (section === 'ignores') {
      return (
        <Section title="Manage ignores" onBack={() => setSection(null)}>
          <div className="space-y-2">
            {ignoredUsers.map((ignored) => (
              <div key={ignored.uid || ignored.id} className="flex items-center gap-2 rounded-xl bg-[#1f1f1f] px-3 py-2.5">
                <Avatar src={ignored.photoURL} name={ignored.username || ignored.displayName} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#dedede]">{ignored.username || ignored.displayName}</span>
                <button type="button" onClick={() => unignore(ignored.uid || ignored.id)} className="rounded-lg border border-[#3a3a3a] px-2.5 py-1 text-xs font-semibold text-[#29b6f6] transition hover:border-[#29b6f6]">Unignore</button>
              </div>
            ))}
            {!ignoredUsers.length ? <p className="rounded-xl bg-[#1f1f1f] px-3 py-7 text-center text-sm text-[#8e8e8e]">No ignored members.</p> : null}
          </div>
        </Section>
      );
    }
    if (section === 'locale') {
      return (
        <Section title="Language/Location" onBack={() => setSection(null)}>
          <form onSubmit={saveLocale} className="space-y-3">
            <label className="block space-y-1.5"><span className="text-xs font-medium text-[#b8b8b8]">Language</span><select className="field" value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Spanish</option><option>French</option><option>German</option><option>Arabic</option><option>Hindi</option><option>Portuguese</option></select></label>
            <label className="block space-y-1.5"><span className="text-xs font-medium text-[#b8b8b8]">Country</span><input className="field" value={country} maxLength={60} onChange={(event) => setCountry(event.target.value)} placeholder="Your country" /></label>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
          </form>
        </Section>
      );
    }
    if (section === 'email') {
      return (
        <Section title="Edit email" onBack={() => setSection(null)}>
          <form onSubmit={saveEmail} className="space-y-3">
            <label className="block space-y-1.5"><span className="text-xs font-medium text-[#b8b8b8]">Email address</span><input type="email" className="field" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
            <p className="text-[11px] text-[#8e8e8e]">You may need to sign in again before changing your email.</p>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Saving…' : 'Update email'}</button>
          </form>
        </Section>
      );
    }
    if (section === 'password') {
      return (
        <Section title="Change password" onBack={() => setSection(null)}>
          <div className="space-y-3">
            <p className="rounded-xl bg-[#1f1f1f] px-3 py-3 text-sm leading-6 text-[#b8b8b8]">We will send a password reset link to <span className="font-semibold text-white">{profile?.email || 'your email'}</span>.</p>
            <button type="button" onClick={sendPasswordReset} disabled={busy} className="w-full rounded-xl bg-[#29b6f6] px-4 py-2.5 text-sm font-bold text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50">{busy ? 'Sending…' : 'Send password reset email'}</button>
          </div>
        </Section>
      );
    }
    if (section === 'logout') {
      return (
        <Section title="Logout options" onBack={() => setSection(null)}>
          <div className="space-y-3">
            <p className="rounded-xl bg-[#1f1f1f] px-3 py-3 text-sm leading-6 text-[#b8b8b8]">End your session on this device. You can sign in again at any time.</p>
            <button type="button" onClick={handleLogout} className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20">Log out</button>
          </div>
        </Section>
      );
    }
    if (section === 'delete') {
      return (
        <Section title="Delete account" onBack={() => { setDeleteConfirm(false); setSection(null); }}>
          <div className="space-y-3">
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-3 text-sm leading-6 text-rose-200">Deleting your account is permanent and cannot be undone.</p>
            {deleteConfirm ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDeleteConfirm(false)} className="rounded-xl border border-[#3a3a3a] px-4 py-2.5 text-sm font-semibold text-[#dedede] transition hover:bg-white/5">Cancel</button>
                <button type="button" onClick={handleDelete} disabled={busy} className="rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-600 disabled:opacity-50">{busy ? 'Deleting…' : 'Delete permanently'}</button>
              </div>
            ) : (
              <button type="button" onClick={() => setDeleteConfirm(true)} className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20">Delete my account</button>
            )}
          </div>
        </Section>
      );
    }
    return null;
  }

  return (
    <>
      <Modal open={open} onClose={onClose} title="Edit profile" hideHeader>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#222222] px-3 py-1 text-xs font-semibold text-[#dedede]"><Star size={13} className="text-[#29b6f6]" /> Lv {level}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#222222] px-3 py-1 text-xs font-semibold text-[#dedede]"><ThumbsUp size={13} className="text-[#29b6f6]" /> {likes.length}</span>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-[#222222] p-1">
            <button type="button" onClick={() => setPreviewOpen(true)} className="grid h-8 w-8 place-items-center rounded-full text-[#b8b8b8] transition hover:bg-white/5 hover:text-[#29b6f6]" aria-label="Preview profile" title="Preview"><Eye size={16} /></button>
            <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-[#b8b8b8] transition hover:bg-white/5 hover:text-white" aria-label="Close edit profile" title="Close"><X size={16} /></button>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="relative">
            {profile?.photoURL ? (
              <img src={profile.photoURL} alt={profile.username || profile.displayName || 'Profile'} className="h-24 w-24 rounded-2xl object-cover" />
            ) : (
              <div className="grid h-24 w-24 place-items-center rounded-2xl bg-brand-500 text-3xl font-bold text-white">{(profile?.username || profile?.displayName || 'U').charAt(0).toUpperCase()}</div>
            )}
            <button type="button" onClick={() => saveUpdates({ photoURL: '' }, 'Profile photo removed.')} disabled={busy || !profile?.photoURL} className="absolute -bottom-1 -left-1 grid h-7 w-7 place-items-center rounded-full border-2 border-[#1c1c1c] bg-rose-500 text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Remove profile photo" title="Remove photo"><X size={13} /></button>
            <label className="absolute -bottom-1 -right-1 grid h-7 w-7 cursor-pointer place-items-center rounded-full border-2 border-[#1c1c1c] bg-[#29b6f6] text-[#141414] transition hover:bg-[#4fc3f7]" title="Change photo">
              <Camera size={14} />
              <input type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={handleAvatar} disabled={busy} aria-label="Change profile photo" />
            </label>
          </div>
          <p className="mt-3 text-base font-semibold text-white">{profile?.username || profile?.displayName || 'Member'}</p>
          {elevatedRole ? <Badge tone="amber">{profile.role}</Badge> : null}
        </div>

        {section ? (
          <div className="mt-5">{renderSection()}</div>
        ) : (
          <>
            <div className="mt-5 flex rounded-xl bg-[#1a1a1a] p-1">
              {['Account', 'More'].map((tab) => (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${activeTab === tab ? 'bg-[#222222] text-white' : 'text-[#8e8e8e] hover:text-[#dedede]'}`}>{tab}</button>
              ))}
            </div>
            <div className="mt-3 grid gap-2">
              {(activeTab === 'Account' ? accountOptions : moreOptions).map(({ key, label, icon: Icon, danger }) => (
                <button key={key} type="button" onClick={() => openSection(key)} className={`${optionRow} ${danger ? 'text-rose-300 hover:text-rose-200' : ''}`}>
                  <Icon size={17} className={danger ? 'text-rose-300' : 'text-[#29b6f6]'} />
                  <span className="flex-1">{label}</span>
                  <ChevronRight size={15} className="text-[#8e8e8e]" />
                </button>
              ))}
            </div>
          </>
        )}
      </Modal>
      <ProfileModal open={previewOpen} user={profile} onClose={() => setPreviewOpen(false)} />
    </>
  );
}
