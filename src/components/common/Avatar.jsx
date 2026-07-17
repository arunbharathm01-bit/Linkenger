export default function Avatar({ src, name = 'User', size = 'md', status }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-20 w-20 text-xl' };
  const statusColors = {
    online: 'bg-emerald-400',
    away: 'bg-amber-400',
    busy: 'bg-rose-400',
    offline: 'bg-slate-500',
  };

  return (
    <div className={`relative shrink-0 overflow-visible rounded-full ${sizes[size]}`}>
      {src ? (
        <img src={src} alt={name} className="h-full w-full rounded-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center rounded-full bg-brand-500 font-bold text-white">
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      {status ? <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-950 ${statusColors[status] || statusColors.offline}`} /> : null}
    </div>
  );
}
