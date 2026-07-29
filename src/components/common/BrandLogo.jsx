import logo from '../../assets/linkenger-logo.png';

export default function BrandLogo({ compact = false, className = '', subtitle = true }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="relative grid h-11 w-11 shrink-0 overflow-hidden rounded-2xl bg-[#06112b] shadow-[0_8px_22px_rgba(37,99,235,0.28)]" aria-label="Linkenger">
        <img src={logo} alt="" className="absolute left-1/2 top-[-17px] h-[102px] max-w-none -translate-x-1/2" />
      </span>
      {!compact ? (
        <span className="min-w-0 leading-tight">
          <span className="block text-lg font-black tracking-tight text-white">Linkenger</span>
          {subtitle ? <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-brand-400">Connect · Chat · Belong</span> : null}
        </span>
      ) : null}
    </div>
  );
}
