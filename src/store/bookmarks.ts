import { useAppStore } from './app-store';

const EMPTY: string[] = [];
// Local to this device. A guest and each signed-in learner have separate lists.
export function useBookmarks() {
  const owner = useAppStore(s => s.owner ?? 'guest');
  const ids = useAppStore(s => s.settings.bookmarks?.[owner] ?? EMPTY);
  function toggle(id: string) {
    const { settings, updateSettings, owner: current } = useAppStore.getState();
    if ((current ?? 'guest') !== owner) return;
    const list = settings.bookmarks?.[owner] ?? [];
    updateSettings({ bookmarks: { ...settings.bookmarks, [owner]: list.includes(id) ? list.filter(i => i !== id) : [...list, id] } });
  }
  return { ids, toggle };
}
