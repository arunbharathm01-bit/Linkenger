export default function Input({ label, error, className = '', ...props }) {
  return (
    <label className="block space-y-2">
      {label ? <span className="text-sm font-medium text-slate-300">{label}</span> : null}
      <input className={`field ${className}`} {...props} />
      {error ? <span className="text-xs text-rose-300">{error}</span> : null}
    </label>
  );
}
