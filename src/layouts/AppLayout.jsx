import { useCallback, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';
import Navbar from '../components/layout/Navbar.jsx';
import RoomListDrawer from '../components/rooms/RoomListDrawer.jsx';
import NewsDrawer from '../components/news/NewsDrawer.jsx';
import RulesDrawer from '../components/community/RulesDrawer.jsx';
import { MAIN_ROOM_ID } from '../services/roomService';
import { rememberPrivateThread } from '../lib/privateThreads';

export default function AppLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(null);
  const [directMessage, setDirectMessage] = useState(null);
  const [dmMinimized, setDmMinimized] = useState(false);
  const [dmUnread, setDmUnread] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isChat = location.pathname.startsWith('/app/chat');
  const dmActive = Boolean(directMessage) && !dmMinimized;

  const openDirectMessage = useCallback((message) => {
    if (!message?.chatId) return;
    rememberPrivateThread(user?.uid, { id: message.chatId, contact: message.contact });
    setDirectMessage(message);
    setDmMinimized(false);
    setDmUnread(false);
    // The conversation panel lives above the room composer, so make sure the
    // chat page is mounted even when the message was opened from another page.
    if (!location.pathname.startsWith('/app/chat')) navigate(`/app/chat/${MAIN_ROOM_ID}`);
  }, [location.pathname, navigate, user?.uid]);

  const closeDirectMessage = useCallback(() => {
    setDirectMessage(null);
    setDmMinimized(false);
    setDmUnread(false);
  }, []);

  return (
    <div className="min-h-dvh bg-[#141414] text-slate-100">
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default bg-black/35" onClick={() => setOpen(false)} /> : null}
      <Sidebar open={open} onNavigate={() => setOpen(false)} onAction={(action) => { setOpen(false); setDrawer(action); }} />
      <Navbar onMenu={() => setOpen((value) => !value)} onOpenDirectMessage={openDirectMessage} />
      <main className={isChat ? 'min-h-[calc(100dvh-52px)] w-full' : 'mx-auto min-h-[calc(100dvh-52px)] w-full max-w-7xl p-4 md:p-6'}>
        <Outlet context={{
          openDirectMessage,
          directMessage,
          dmActive,
          dmMinimized,
          dmUnread,
          setDmMinimized,
          setDmUnread,
          closeDirectMessage,
        }} />
      </main>
      <RoomListDrawer open={drawer === 'rooms'} onClose={() => setDrawer(null)} />
      <NewsDrawer open={drawer === 'news'} onClose={() => setDrawer(null)} />
      <RulesDrawer open={drawer === 'rules'} onClose={() => setDrawer(null)} />
    </div>
  );
}
