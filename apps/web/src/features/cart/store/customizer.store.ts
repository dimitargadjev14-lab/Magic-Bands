import { createStore } from 'zustand/vanilla';
import type { Customization } from '@magic/contracts';
type CustomizerState = Customization & {
  addedKey: string | null;
  setLoops: (loops: 20 | 40) => void;
  toggleColor: (color: Customization['colors'][number]) => void;
  markAdded: (key: string) => void;
};
export function createCustomizerStore() {
  return createStore<CustomizerState>((set) => ({
    loops: 20,
    colors: [],
    addedKey: null,
    setLoops: (loops) => set({ loops, addedKey: null }),
    toggleColor: (color) =>
      set((state) => ({
        addedKey: null,
        colors: state.colors.includes(color)
          ? state.colors.filter((value) => value !== color)
          : [...state.colors, color],
      })),
    markAdded: (addedKey) => set({ addedKey }),
  }));
}
