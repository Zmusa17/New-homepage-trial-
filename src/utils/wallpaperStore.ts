import type { CSSProperties } from 'react';
import {
  WallpaperItem,
  WallpaperSettings,
  WallpaperTransform,
} from '../types';

const DB_NAME = 'muse_startpage_wallpapers_db';
const DB_VERSION = 1;
const STORE_NAME = 'wallpapers';
const SETTINGS_KEY = 'muse_startpage_wallpaper_settings_v1';
const TRANSFORMS_KEY = 'muse_startpage_wallpaper_transforms_v1';

export const DEFAULT_WALLPAPER_TRANSFORM: WallpaperTransform = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

export const DEFAULT_WALLPAPER_SETTINGS: WallpaperSettings = {
  enabled: true,
  shuffle: true,
  intervalSeconds: 60,
  dimOpacity: 0.48,
};

interface StoredWallpaperRecord {
  id: string;
  name: string;
  blob: Blob;
  addedAt: number;
  transform?: WallpaperTransform;
}

/**
 * Auto-discovers any image files placed directly inside /src/wallpapers/
 */
const BUNDLED_WALLPAPER_MODULES = import.meta.glob<string>(
  '/src/wallpapers/*.{jpg,jpeg,png,webp,avif,gif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true, query: '?url', import: 'default' }
);

function loadSavedTransforms(): Record<string, WallpaperTransform> {
  try {
    const raw = localStorage.getItem(TRANSFORMS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, WallpaperTransform>;
  } catch {
    return {};
  }
}

function saveTransformMap(map: Record<string, WallpaperTransform>): void {
  try {
    localStorage.setItem(TRANSFORMS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getFolderWallpapers(): WallpaperItem[] {
  const transforms = loadSavedTransforms();
  return Object.entries(BUNDLED_WALLPAPER_MODULES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([filePath, url]) => {
      const id = `folder:${filePath}`;
      const name = filePath.split('/').pop() || 'Wallpaper';
      return {
        id,
        name,
        url,
        source: 'folder' as const,
        transform: transforms[id],
      };
    });
}

export function loadWallpaperSettings(): WallpaperSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_WALLPAPER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WallpaperSettings>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_WALLPAPER_SETTINGS.enabled,
      shuffle:
        typeof parsed.shuffle === 'boolean'
          ? parsed.shuffle
          : DEFAULT_WALLPAPER_SETTINGS.shuffle,
      intervalSeconds:
        typeof parsed.intervalSeconds === 'number' && parsed.intervalSeconds >= 0
          ? parsed.intervalSeconds
          : DEFAULT_WALLPAPER_SETTINGS.intervalSeconds,
      dimOpacity:
        typeof parsed.dimOpacity === 'number'
          ? Math.min(0.85, Math.max(0.15, parsed.dimOpacity))
          : DEFAULT_WALLPAPER_SETTINGS.dimOpacity,
    };
  } catch {
    return DEFAULT_WALLPAPER_SETTINGS;
  }
}

export function saveWallpaperSettings(settings: WallpaperSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function openWallpaperDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadUploadedWallpapers(): Promise<WallpaperItem[]> {
  try {
    const db = await openWallpaperDb();
    const transforms = loadSavedTransforms();
    return await new Promise<WallpaperItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredWallpaperRecord[]) || [];
        records.sort((a, b) => a.addedAt - b.addedAt);
        const items: WallpaperItem[] = records.map((rec) => ({
          id: rec.id,
          name: rec.name,
          url: URL.createObjectURL(rec.blob),
          source: 'uploaded',
          transform: rec.transform ?? transforms[rec.id],
        }));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveUploadedWallpapers(
  files: File[],
  initialTransform?: WallpaperTransform
): Promise<WallpaperItem[]> {
  const imageFiles = files.filter((file) => file.type.startsWith('image/'));
  if (imageFiles.length === 0) return [];

  const db = await openWallpaperDb();
  const baseTime = Date.now();
  const created: WallpaperItem[] = [];

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    imageFiles.forEach((file, index) => {
      const id = `upload:${baseTime}-${index}-${Math.random().toString(36).slice(2, 7)}`;
      const record: StoredWallpaperRecord = {
        id,
        name: file.name,
        blob: file,
        addedAt: baseTime + index,
        transform: initialTransform,
      };
      store.put(record);
      created.push({
        id,
        name: file.name,
        url: URL.createObjectURL(file),
        source: 'uploaded',
        transform: initialTransform,
      });
    });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  if (initialTransform && created.length > 0) {
    const map = loadSavedTransforms();
    created.forEach((item) => {
      map[item.id] = initialTransform;
    });
    saveTransformMap(map);
  }

  return created;
}

export async function updateWallpaperTransform(
  id: string,
  source: 'folder' | 'uploaded',
  transform: WallpaperTransform
): Promise<void> {
  const map = loadSavedTransforms();
  map[id] = transform;
  saveTransformMap(map);

  if (source === 'uploaded') {
    try {
      const db = await openWallpaperDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(id);
        getReq.onsuccess = () => {
          const rec = getReq.result as StoredWallpaperRecord | undefined;
          if (rec) {
            store.put({ ...rec, transform });
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // localStorage map already persisted it
    }
  }
}

export async function deleteUploadedWallpaper(id: string): Promise<void> {
  const map = loadSavedTransforms();
  if (map[id]) {
    delete map[id];
    saveTransformMap(map);
  }

  const db = await openWallpaperDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearUploadedWallpapers(): Promise<void> {
  const map = loadSavedTransforms();
  Object.keys(map).forEach((key) => {
    if (key.startsWith('upload:')) {
      delete map[key];
    }
  });
  saveTransformMap(map);

  const db = await openWallpaperDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function getWallpaperImageStyle(
  transform?: WallpaperTransform
): CSSProperties {
  const t = transform ?? DEFAULT_WALLPAPER_TRANSFORM;
  const scale = Math.min(3, Math.max(1, t.scale));
  const clampedOffsetX = Math.min(50, Math.max(-50, t.offsetX));
  const clampedOffsetY = Math.min(50, Math.max(-50, t.offsetY));

  // Edge-free pan: use objectPosition for base overflow + clamped translate for zoomed overflow
  const objX = 50 - clampedOffsetX;
  const objY = 50 - clampedOffsetY;
  const maxZoomShift = scale > 1 ? ((scale - 1) / (2 * scale)) * 100 : 0;
  const tx = (clampedOffsetX / 50) * maxZoomShift;
  const ty = (clampedOffsetY / 50) * maxZoomShift;

  return {
    objectPosition: `${objX}% ${objY}%`,
    transform: `translate3d(${tx}%, ${ty}%, 0) scale(${scale})`,
    transformOrigin: 'center center',
  };
}
