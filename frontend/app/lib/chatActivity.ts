// Simple global chat activity state without external deps
// Tracks which chat window is currently active to suppress duplicate toasts

export type ActiveChat =
  | { type: 'private'; userId: string }
  | { type: 'group'; groupId: string }
  | null;

let activeChat: ActiveChat = null;
const listeners = new Set<() => void>();

export function setActiveChat(chat: ActiveChat) {
  activeChat = chat;
  listeners.forEach((l) => l());
}

export function clearActiveChat() {
  activeChat = null;
  listeners.forEach((l) => l());
}

export function getActiveChat(): ActiveChat {
  return activeChat;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
