import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export default function SideDrawer({ open, title, onClose, actions, children }) {
  return <AnimatePresence>{open ? <><motion.button type="button" aria-label={`Close ${title}`} className="fixed inset-0 z-50 bg-black/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} /><motion.aside className="fixed inset-y-0 left-0 z-[60] flex w-[min(25rem,100vw)] flex-col border-r border-[#262626] bg-[#181818]" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.18, ease: 'easeOut' }} aria-label={title}><header className="flex items-center gap-3 border-b border-[#262626] bg-[#1c1c1c] px-4 py-3"><h2 className="flex-1 text-base font-bold text-white">{title}</h2>{actions}<button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" aria-label={`Close ${title}`}><X size={19} /></button></header>{children}</motion.aside></> : null}</AnimatePresence>;
}
