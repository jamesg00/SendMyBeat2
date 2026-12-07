import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// "Add top 3 tags as hashtags" in Upload Studio: on unless the producer turns it off. Saved on the
// device like the wallpaper, so it isn't cleared with the saved work on sign-out.

const prefsDir = Platform.OS !== 'web' ? new Directory(Paths.document, 'prefs') : null;
const prefsFile = prefsDir ? new File(prefsDir, 'auto-hashtags.json') : null;
const WEB_KEY = 'smb_auto_hashtags';

function load(): boolean {
  try {
    const raw = prefsFile ? (prefsFile.exists ? prefsFile.textSync() : null) : globalThis.localStorage?.getItem(WEB_KEY);
    return raw ? (JSON.parse(raw) as { on?: boolean }).on !== false : true;
  } catch {
    return true;
  }
}

function save(on: boolean) {
  const raw = JSON.stringify({ on });
  try {
    if (prefsFile && prefsDir) {
      if (!prefsDir.exists) prefsDir.create({ intermediates: true });
      prefsFile.write(raw);
    } else {
      globalThis.localStorage?.setItem(WEB_KEY, raw);
    }
  } catch {
    // keeping the choice is best effort
  }
}

let autoHashtags = load();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function setAutoHashtags(on: boolean) {
  if (on === autoHashtags) return;
  autoHashtags = on;
  save(on);
  listeners.forEach((l) => l());
}

export function useAutoHashtags(): boolean {
  return useSyncExternalStore(subscribe, () => autoHashtags);
}
