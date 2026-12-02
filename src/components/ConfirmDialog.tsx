import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../context/AppContext';

export function ConfirmDialog() {
  const { confirmDialog, closeConfirm } = useApp();

  useEffect(() => {
    if (!confirmDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeConfirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDialog, closeConfirm]);

  return (
    <AnimatePresence>
      {confirmDialog && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          onClick={closeConfirm}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="ios-overlay w-full max-w-[380px] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="text-[17px] font-semibold text-[var(--fg)]">
              {confirmDialog.title}
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--fg-secondary)]">
              {confirmDialog.description}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={closeConfirm}
                className="ios-btn-glass h-10 rounded-full px-4 text-[13.5px] font-medium cursor-pointer"
              >
                取消
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  confirmDialog.onConfirm();
                  closeConfirm();
                }}
                className={`h-10 rounded-full px-5 text-[13.5px] font-semibold cursor-pointer ${
                  confirmDialog.danger ? 'ios-btn-danger' : 'ios-btn-primary'
                }`}
              >
                {confirmDialog.confirmLabel || '确认'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
