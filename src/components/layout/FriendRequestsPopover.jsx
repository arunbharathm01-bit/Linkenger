import { Check, UserPlus, X } from 'lucide-react';
import Avatar from '../common/Avatar.jsx';

export default function FriendRequestsPopover({ open, requests = [], onRespond }) {
  if (!open) return null;

  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1rem))] rounded-xl border border-[#262626] bg-[#1c1c1c] p-2 shadow-2xl max-sm:fixed max-sm:left-1/2 max-sm:right-auto max-sm:top-[56px] max-sm:-translate-x-1/2" role="dialog" aria-label="Friend requests">
      <div className="flex items-center gap-2 border-b border-[#262626] px-2 pb-2">
        <UserPlus size={16} className="text-[#29b6f6]" />
        <span className="flex-1 text-sm font-bold text-white">Friend requests</span>
        {requests.length ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#29b6f6] px-1 text-[10px] font-bold text-[#141414]">{requests.length > 9 ? '9+' : requests.length}</span> : null}
      </div>
      <div className="max-h-80 overflow-y-auto py-1">
        {requests.map((request) => (
          <div key={request.id} className="flex items-center gap-2 rounded-lg px-2 py-2 transition hover:bg-white/5">
            <Avatar src={request.fromPhoto} name={request.fromName} size="sm" status="online" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#ededed]">{request.fromName || 'Member'}</span>
            <button type="button" onClick={() => onRespond(request, 'rejected')} className="grid h-8 w-8 place-items-center rounded-full text-rose-300 transition hover:bg-rose-500/10" aria-label={`Decline friend request from ${request.fromName || 'member'}`} title="Decline"><X size={16} /></button>
            <button type="button" onClick={() => onRespond(request, 'accepted')} className="grid h-8 w-8 place-items-center rounded-full text-emerald-300 transition hover:bg-emerald-500/10" aria-label={`Accept friend request from ${request.fromName || 'member'}`} title="Accept"><Check size={16} /></button>
          </div>
        ))}
        {!requests.length ? <p className="px-3 py-7 text-center text-sm text-[#8e8e8e]">No friend requests.</p> : null}
      </div>
    </div>
  );
}
