type ToastListener = (message: string) => void;

const listeners = new Set<ToastListener>();

export function showToast(message: string) {
  listeners.forEach((fn) => fn(message));
}

export function subscribeToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
