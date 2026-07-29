import { useEffect, useState } from 'react';
import Button from '../components/common/Button.jsx';
import { notify } from '../components/common/Toast';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useTheme } from '../contexts/ThemeContext.jsx';
import { updateProfile } from '../services/userService';

export default function Settings() {
  const { user } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.notificationsEnabled ?? true);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('linkenger-sound-enabled') !== 'false');

  useEffect(() => {
    setNotificationsEnabled(user?.notificationsEnabled ?? true);
  }, [user?.notificationsEnabled]);
  async function save() {
    try {
      await updateProfile(user.uid, { notificationsEnabled, theme: darkMode ? 'dark' : 'light' });
      localStorage.setItem('linkenger-sound-enabled', String(soundEnabled));
      notify.success('Settings saved.');
    } catch (error) {
      notify.error(error.message || 'Unable to save settings.');
    }
  }
  async function enableBrowserNotifications() {
    if (!('Notification' in window)) {
      notify.error('Browser notifications are not supported on this device.');
      return;
    }
    const permission = await Notification.requestPermission();
    notify[permission === 'granted' ? 'success' : 'error'](permission === 'granted' ? 'Browser notifications enabled.' : 'Browser notifications were not enabled.');
  }
  return (
    <div className="glass mx-auto max-w-3xl rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Settings</h1>
      <div className="mt-6 divide-y divide-line">
        <label className="flex items-center justify-between py-4"><span><b className="text-white">Dark Mode</b><p className="text-sm text-slate-400">Use the dark glass interface.</p></span><input type="checkbox" checked={darkMode} onChange={(event) => setDarkMode(event.target.checked)} /></label>
        <label className="flex items-center justify-between py-4"><span><b className="text-white">Notifications</b><p className="text-sm text-slate-400">Receive friend requests, mentions, admin messages, and invites.</p></span><input type="checkbox" checked={notificationsEnabled} onChange={(event) => setNotificationsEnabled(event.target.checked)} /></label>
        <label className="flex items-center justify-between py-4"><span><b className="text-white">Notification sound</b><p className="text-sm text-slate-400">Play a subtle alert for new notifications while Linkenger is open.</p></span><input type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} /></label>
        <div className="flex flex-wrap items-center justify-between gap-3 py-4"><span><b className="text-white">Browser notifications</b><p className="text-sm text-slate-400">Show alerts while the Linkenger tab is open.</p></span><Button type="button" variant="secondary" onClick={enableBrowserNotifications}>Enable</Button></div>
        <div className="py-4"><b className="text-white">Privacy</b><p className="text-sm text-slate-400">Blocked users cannot contact you through friend workflows.</p></div>
        <div className="py-4"><b className="text-white">Security</b><p className="text-sm text-slate-400">Password and Google sign-in are managed by Firebase Authentication.</p></div>
        <div className="py-4"><b className="text-rose-300">Delete Account</b><p className="text-sm text-slate-400">Delete requests should be fulfilled by a trusted backend function.</p></div>
      </div>
      <Button onClick={save}>Save Settings</Button>
    </div>
  );
}
