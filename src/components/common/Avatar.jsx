export default function Avatar({ src, name = 'User', size = 'md', status, className = '' }) {
  const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-20 w-20 text-xl', xl: 'h-[76px] w-[76px] text-2xl' };
  const statusColors = {
    online: 'bg-emerald-400',
    away: 'bg-amber-400',
    busy: 'bg-rose-400',
    offline: 'bg-slate-500',
  };

  return (
    <div className={`relative shrink-0 overflow-visible rounded-full ${sizes[size]} ${className}`}>
      {src ? (
        <img src={src} alt={name} className="h-full w-full rounded-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center rounded-full bg-brand-500 font-bold text-white">
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      {status ? <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#1c1c1c] ${statusColors[status] || statusColors.offline}`} /> : null}
    </div>
  );
}
