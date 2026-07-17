import { Loader2 } from 'lucide-react';

const variants = {
  primary: 'bg-brand-500 text-white hover:bg-brand-400 focus:ring-brand-400/30',
  secondary: 'bg-white/8 text-slate-100 hover:bg-white/12 focus:ring-white/20',
  ghost: 'bg-transparent text-slate-300 hover:bg-white/8 focus:ring-white/10',
  danger: 'bg-rose-500/90 text-white hover:bg-rose-400 focus:ring-rose-400/30',
};

export default function Button({ children, className = '', variant = 'primary', isLoading = false, icon: Icon, ...props }) {
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading ? <Loader2 size={16} className="animate-spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}
