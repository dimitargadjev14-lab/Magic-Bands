import { createStore } from 'zustand/vanilla';

export function createAuthStore() {
  return createStore<{
    uid: string | null;
    ready: boolean;
    setSession: (uid: string | null) => void;
  }>((set) => ({
    uid: null,
    ready: false,
    setSession: (uid) => set({ uid, ready: true }),
  }));
}
