export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type ToastListener = (toasts: ToastItem[]) => void;

let toasts: ToastItem[] = [];
const listeners = new Set<ToastListener>();

function emit() {
  for (const listener of listeners) listener(toasts);
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener(toasts);
  return () => {
    listeners.delete(listener);
  };
}

export function showToast(message: string, tone: ToastTone = "info") {
  const id = Date.now() + Math.floor(Math.random() * 1000);
  toasts = [...toasts.slice(-2), { id, message, tone }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
  }, 3600);
}

export function dismissToast(id: number) {
  toasts = toasts.filter((toast) => toast.id !== id);
  emit();
}
