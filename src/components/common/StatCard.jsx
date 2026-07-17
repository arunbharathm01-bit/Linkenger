export default function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="surface rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold text-white">{value}</p>
        </div>
        {Icon ? <Icon className="text-brand-400" size={28} /> : null}
      </div>
    </div>
  );
}
