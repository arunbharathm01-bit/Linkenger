import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar.jsx';
import Navbar from '../components/layout/Navbar.jsx';

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const isChat = location.pathname.startsWith('/app/chat');

  return (
    <div className="min-h-dvh bg-[#141414] text-slate-100">
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default bg-black/35" onClick={() => setOpen(false)} /> : null}
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      <Navbar onMenu={() => setOpen((value) => !value)} />
      <main className={isChat ? 'min-h-[calc(100dvh-52px)] w-full' : 'mx-auto min-h-[calc(100dvh-52px)] w-full max-w-7xl p-4 md:p-6'}>
        <Outlet />
      </main>
    </div>
  );
}
