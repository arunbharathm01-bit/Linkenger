import { Link, Navigate } from 'react-router-dom';
import { MessageCircle, ShieldCheck, Sparkles, Users } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import BrandLogo from '../components/common/BrandLogo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Landing() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/app/chat/main" replace />;

  return (
    <main className="min-h-screen px-4 py-6">
      <nav className="mx-auto flex max-w-7xl items-center justify-between">
        <BrandLogo subtitle={false} />
        <div className="flex gap-2">
          <Link to="/login"><Button variant="ghost">Login</Button></Link>
          <Link to="/register"><Button>Join Free</Button></Link>
        </div>
      </nav>
      <section className="mx-auto grid min-h-[calc(100vh-92px)] max-w-7xl items-center gap-10 py-12 lg:grid-cols-[1fr_0.85fr]">
        <div>
          <h1 className="max-w-3xl text-5xl font-black leading-tight text-white md:text-7xl">Find your people on <span className="bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 bg-clip-text text-transparent">Linkenger</span>.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
            A real-time place to connect, chat, and belong — with welcoming communities, private conversations, and thoughtful moderation.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register"><Button icon={Sparkles}>Create account</Button></Link>
            <Link to="/login"><Button variant="secondary" icon={MessageCircle}>Sign in</Button></Link>
          </div>
        </div>
        <div className="glass rounded-3xl p-4">
          <div className="rounded-2xl border border-line bg-slate-950/70">
            <div className="border-b border-line p-4">
              <p className="font-bold text-white"># main-room</p>
              <p className="text-sm text-slate-400">2,481 members · 382 online</p>
            </div>
            <div className="space-y-3 p-4">
              {[
                ['Maya', 'Anyone joining movie night?'],
                ['Arun', 'Pinned the weekly hangout. Bring snacks.'],
                ['Nova', 'The new Linkenger theme looks clean.'],
              ].map(([name, text]) => (
                <div key={name} className="flex gap-3 rounded-2xl bg-white/5 p-3">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-500 font-bold">{name[0]}</div>
                  <div><p className="font-semibold text-white">{name}</p><p className="text-sm text-slate-300">{text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto -mt-12 grid max-w-7xl gap-3 pb-8 md:grid-cols-3">
        {[
          [Users, 'Live communities', 'Public and private rooms with realtime membership.'],
          [ShieldCheck, 'Admin controls', 'Mute, ban, promote, report, and manage users.'],
          [Sparkles, 'Modern chat UX', 'Fast room messaging, private conversations, uploads, replies, and edits.'],
        ].map(([Icon, title, body]) => (
          <div key={title} className="surface rounded-2xl p-5">
            <Icon className="text-brand-400" />
            <h2 className="mt-3 font-bold text-white">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">{body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
