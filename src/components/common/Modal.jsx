import { X } from 'lucide-react';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Button from './Button.jsx';

export default function Modal({ open, title, children, onClose, headerActions = null, hideClose = false, hideHeader = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} className="glass max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl p-5" initial={{ scale: 0.96, y: 14 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 14 }} onClick={(event) => event.stopPropagation()}>
            {!hideHeader ? (
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-white">{title}</h2>
                <div className="flex items-center gap-1">
                  {headerActions}
                  {!hideClose ? (
                    <Button variant="ghost" onClick={onClose} aria-label="Close" className="h-9 w-9 rounded-full px-0 !text-white hover:bg-white/15">
                      <X size={18} />
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
