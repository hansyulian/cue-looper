import { useEffect, useRef, type PropsWithChildren } from 'react';

type ModalProps = PropsWithChildren<{
  open: boolean;
  /** Called on Esc, a click on the backdrop, or when the dialog closes itself. */
  onClose: () => void;
  label: string;
  className?: string;
}>;

/**
 * Modal built on the native <dialog>: it traps focus, closes on Esc and puts everything
 * else behind it. Mark one control with `data-autofocus` to focus it when the modal opens. Children are only rendered while open, so each opening starts fresh.
 */
export function Modal(props: ModalProps) {
  const { open, onClose, label, className, children } = props;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() focuses the first control; honour an explicit choice instead.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        // The backdrop belongs to the dialog element, so a click that lands on it directly
        // (not on its content) is a click outside.
        if (e.target === e.currentTarget) onClose();
      }}
      className={`bg-slate-900 p-0 text-slate-100 backdrop:bg-black/60 ${className ?? ''}`}
    >
      {open && children}
    </dialog>
  );
}
