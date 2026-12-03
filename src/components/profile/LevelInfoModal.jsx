import { Sparkles, Star } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { xpStats } from '../../services/progressService';

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-[#262626] bg-[#1c1c1c] px-3 py-3 text-center">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8e8e8e]">{label}</p>
      <p className="mt-1 text-lg font-bold text-white">{value}</p>
    </div>
  );
}

export default function LevelInfoModal({ open, onClose, user }) {
  const stats = xpStats(user);

  return (
    <Modal open={open} onClose={onClose} title="Level info">
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#29b6f6]/25 bg-gradient-to-br from-[#29b6f6]/15 via-[#1c1c1c] to-[#181818] p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#29b6f6]/15 text-[#29b6f6]"><Star size={26} /></div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#8e8e8e]">Current level</p>
              <p className="text-3xl font-black leading-tight text-white">Lv {stats.level}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[11px] text-[#8e8e8e]">Total XP</p>
              <p className="text-lg font-bold text-[#29b6f6]">{stats.total}</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#8e8e8e]">
              <span>{stats.progress} / {stats.required} XP to next level</span>
              <span>{Math.round(stats.percent)}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#262626]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#29b6f6] to-emerald-400 transition-all" style={{ width: `${stats.percent}%` }} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Weekly" value={stats.weekly} />
          <Stat label="Monthly" value={stats.monthly} />
          <Stat label="Total" value={stats.total} />
        </div>

        <p className="flex items-start gap-2 rounded-xl border border-[#262626] bg-[#1c1c1c] px-3 py-2.5 text-xs leading-5 text-[#8e8e8e]">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-[#29b6f6]" />
          Earn +1 XP for every message sent in a chat room. Every 10 XP advances one level. Direct messages do not grant XP.
        </p>
      </div>
    </Modal>
  );
}
