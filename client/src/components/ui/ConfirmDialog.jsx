import { AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';
import ErrorAlert from './ErrorAlert.jsx';
import Modal from './Modal.jsx';

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  tone = 'danger',
  error,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" dismissible={!loading}>
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertTriangle aria-hidden="true" className="h-5 w-5" />
        </span>
        <p className="pt-1 text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {error ? <ErrorAlert className="mt-4" error={error} title="Delete failed" /> : null}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={tone} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
