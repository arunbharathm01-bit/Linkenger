export default function Badge({ children, tone = 'blue' }) {
  const tones = {
    blue: 'border-brand-400/30 bg-brand-400/10 text-brand-400',
    green: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    amber: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    red: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
    slate: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
  };
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}
