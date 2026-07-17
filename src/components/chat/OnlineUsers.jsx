import Avatar from '../common/Avatar.jsx';

const groups = ['online', 'away', 'busy', 'offline'];

export default function OnlineUsers({ users = [], onSelect }) {
  return (
    <aside className="hidden w-72 shrink-0 border-l border-line bg-slate-950/35 p-4 xl:block">
      <h3 className="mb-4 font-semibold text-white">Online Users</h3>
      <div className="space-y-5">
        {groups.map((group) => {
          const items = users.filter((user) => (user.status || 'offline') === group);
          if (!items.length) return null;
          return (
            <section key={group}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{group} · {items.length}</p>
              <div className="space-y-1">
                {items.map((user) => (
                  <button key={user.uid} onClick={() => onSelect(user)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-white/7">
                    <Avatar src={user.photoURL} name={user.displayName} status={user.status} size="sm" />
                    <span className="min-w-0 truncate text-sm text-slate-200">{user.displayName}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </aside>
  );
}
