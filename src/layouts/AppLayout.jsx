import { useCallback, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar.jsx';
import Navbar from '../components/layout/Navbar.jsx';
import InlineDirectMessage from '../components/chat/InlineDirectMessage.jsx';
import RoomListDrawer from '../components/rooms/RoomListDrawer.jsx';
import NewsDrawer from '../components/news/NewsDrawer.jsx';
import RulesDrawer from '../components/community/RulesDrawer.jsx';

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(null);
  const [directMessage, setDirectMessage] = useState(null);
  const [dmActive, setDmActive] = useState(false);
  const location = useLocation();
  const isChat = location.pathname.startsWith('/app/chat');

  const openDirectMessage = useCallback((message) => {
    setDirectMessage(message);
    setDmActive(Boolean(message));
  }, []);

  const closeDirectMessage = useCallback(() => {
    setDirectMessage(null);
    setDmActive(false);
  }, []);

  return (
    <div className="min-h-dvh bg-[#141414] text-slate-100">
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default bg-black/35" onClick={() => setOpen(false)} /> : null}
      <Sidebar open={open} onNavigate={() => setOpen(false)} onAction={(action) => { setOpen(false); setDrawer(action); }} />
      <Navbar onMenu={() => setOpen((value) => !value)} onOpenRooms={() => setDrawer('rooms')} onOpenDirectMessage={openDirectMessage} />
      <main className={isChat ? 'min-h-[calc(100dvh-52px)] w-full' : 'mx-auto min-h-[calc(100dvh-52px)] w-full max-w-7xl p-4 md:p-6'}>
        <Outlet context={{ openDirectMessage, directMessage, dmActive }} />
      </main>
      <InlineDirectMessage chatId={directMessage?.chatId} contact={directMessage?.contact} onClose={closeDirectMessage} onActiveChange={setDmActive} />
      <RoomListDrawer open={drawer === 'rooms'} onClose={() => setDrawer(null)} />
      <NewsDrawer open={drawer === 'news'} onClose={() => setDrawer(null)} />
      <RulesDrawer open={drawer === 'rules'} onClose={() => setDrawer(null)} />
    </div>
  );
}
