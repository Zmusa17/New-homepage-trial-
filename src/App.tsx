/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ActionsDock } from './components/ActionsDock';
import { LifeTimerCard } from './components/LifeTimerCard';
import { PinnedDock } from './components/PinnedDock';
import { ProgressPlannerCard } from './components/ProgressPlannerCard';
import { WallpaperManagerModal } from './components/WallpaperManagerModal';
import {
  WallpaperItem,
  WallpaperSettings,
  WallpaperTransform,
} from './types';
import {
  clearUploadedWallpapers,
  deleteUploadedWallpaper,
  getFolderWallpapers,
  getWallpaperImageStyle,
  loadUploadedWallpapers,
  loadWallpaperSettings,
  saveUploadedWallpapers,
  saveWallpaperSettings,
  updateWallpaperTransform,
} from './utils/wallpaperStore';

const HEADER_HIDE_DELAY_MS = 25000;

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isPinnedManageOpen, setIsPinnedManageOpen] = useState(false);
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false);

  // Welcome header auto-hides to 100% transparent after 25s until touched directly
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const headerTimerRef = useRef<number | null>(null);

  const [folderWallpapers, setFolderWallpapers] = useState<WallpaperItem[]>(() =>
    getFolderWallpapers()
  );
  const [uploadedWallpapers, setUploadedWallpapers] = useState<WallpaperItem[]>(
    []
  );
  const [wallpaperSettings, setWallpaperSettings] = useState<WallpaperSettings>(
    () => loadWallpaperSettings()
  );
  const [activeWallpaperIndex, setActiveWallpaperIndex] = useState(0);
  const [previousWallpaper, setPreviousWallpaper] =
    useState<WallpaperItem | null>(null);

  const uploadedRef = useRef<WallpaperItem[]>([]);
  uploadedRef.current = uploadedWallpapers;

  const wallpapers = useMemo(
    () => [...folderWallpapers, ...uploadedWallpapers],
    [folderWallpapers, uploadedWallpapers]
  );

  // Schedule 25s header fade-out
  const resetHeaderHideTimer = useCallback(() => {
    if (headerTimerRef.current !== null) {
      window.clearTimeout(headerTimerRef.current);
    }
    setIsHeaderVisible(true);
    headerTimerRef.current = window.setTimeout(() => {
      setIsHeaderVisible(false);
      headerTimerRef.current = null;
    }, HEADER_HIDE_DELAY_MS);
  }, []);

  useEffect(() => {
    resetHeaderHideTimer();
    return () => {
      if (headerTimerRef.current !== null) {
        window.clearTimeout(headerTimerRef.current);
      }
    };
  }, [resetHeaderHideTimer]);

  // Live 1-second clock
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Load saved wallpapers from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    void loadUploadedWallpapers().then((loaded) => {
      if (cancelled) {
        loaded.forEach((item) => URL.revokeObjectURL(item.url));
        return;
      }
      setUploadedWallpapers(loaded);
      const total = folderWallpapers.length + loaded.length;
      if (total > 1 && loadWallpaperSettings().shuffle) {
        setActiveWallpaperIndex(Math.floor(Math.random() * total));
      }
    });

    return () => {
      cancelled = true;
      uploadedRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [folderWallpapers.length]);

  const currentWallpaper =
    wallpaperSettings.enabled && wallpapers.length > 0
      ? wallpapers[activeWallpaperIndex % wallpapers.length]
      : null;

  const currentWallpaperRef = useRef<WallpaperItem | null>(null);

  const advanceWallpaper = useCallback(() => {
    if (wallpapers.length <= 1) return;
    setPreviousWallpaper(currentWallpaperRef.current);
    setActiveWallpaperIndex((prev) => {
      const safePrev = prev % wallpapers.length;
      if (wallpaperSettings.shuffle) {
        let next = Math.floor(Math.random() * wallpapers.length);
        if (next === safePrev) {
          next = (safePrev + 1) % wallpapers.length;
        }
        return next;
      }
      return (safePrev + 1) % wallpapers.length;
    });
  }, [wallpapers.length, wallpaperSettings.shuffle]);

  // Track current wallpaper for smooth crossfade
  useEffect(() => {
    currentWallpaperRef.current = currentWallpaper;
  }, [currentWallpaper]);

  // Wallpaper shuffle timer
  useEffect(() => {
    if (
      !wallpaperSettings.enabled ||
      wallpapers.length <= 1 ||
      wallpaperSettings.intervalSeconds <= 0
    ) {
      return;
    }

    const timerId = window.setInterval(
      advanceWallpaper,
      wallpaperSettings.intervalSeconds * 1000
    );
    return () => window.clearInterval(timerId);
  }, [
    wallpaperSettings.enabled,
    wallpaperSettings.intervalSeconds,
    wallpapers.length,
    advanceWallpaper,
  ]);

  const handleUpdateWallpaperSettings = (next: WallpaperSettings) => {
    setWallpaperSettings(next);
    saveWallpaperSettings(next);
  };

  const handleAddWallpaperFiles = async (
    files: File[],
    initialTransform?: WallpaperTransform
  ) => {
    const added = await saveUploadedWallpapers(files, initialTransform);
    if (added.length === 0) return;

    const prevTotal = folderWallpapers.length + uploadedWallpapers.length;
    setUploadedWallpapers((prev) => [...prev, ...added]);

    // If a single newly-framed image was applied (or library was empty), show it immediately
    if (added.length === 1 || prevTotal === 0) {
      setPreviousWallpaper(currentWallpaperRef.current);
      setActiveWallpaperIndex(prevTotal);
    }

    if (!wallpaperSettings.enabled) {
      handleUpdateWallpaperSettings({ ...wallpaperSettings, enabled: true });
    }
  };

  const handleUpdateWallpaperTransform = async (
    wallpaper: WallpaperItem,
    transform: WallpaperTransform
  ) => {
    await updateWallpaperTransform(wallpaper.id, wallpaper.source, transform);
    if (wallpaper.source === 'uploaded') {
      setUploadedWallpapers((prev) =>
        prev.map((item) =>
          item.id === wallpaper.id ? { ...item, transform } : item
        )
      );
    } else {
      setFolderWallpapers((prev) =>
        prev.map((item) =>
          item.id === wallpaper.id ? { ...item, transform } : item
        )
      );
    }
  };

  const handleRemoveWallpaper = async (id: string) => {
    const target = uploadedWallpapers.find((w) => w.id === id);
    await deleteUploadedWallpaper(id);
    if (target) {
      URL.revokeObjectURL(target.url);
    }
    setUploadedWallpapers((prev) => prev.filter((item) => item.id !== id));
    setActiveWallpaperIndex(0);
    setPreviousWallpaper(null);
  };

  const handleClearUploadedWallpapers = async () => {
    await clearUploadedWallpapers();
    uploadedWallpapers.forEach((item) => URL.revokeObjectURL(item.url));
    setUploadedWallpapers([]);
    setActiveWallpaperIndex(0);
    setPreviousWallpaper(null);
  };

  const handleSelectWallpaperIndex = (index: number) => {
    setPreviousWallpaper(currentWallpaperRef.current);
    setActiveWallpaperIndex(index);
    if (!wallpaperSettings.enabled) {
      handleUpdateWallpaperSettings({ ...wallpaperSettings, enabled: true });
    }
  };

  const scrollToDetails = () => {
    const el = document.getElementById('details');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main
      className={`relative w-full min-h-dvh text-[#f0ecf7] overflow-x-clip ${
        currentWallpaper ? 'bg-[#14131a]' : 'startpage-canvas'
      }`}
      aria-label="Personal Startpage"
    >
      {/* Crossfading Wallpaper Backdrop Layer */}
      {currentWallpaper && (
        <div
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          {previousWallpaper && previousWallpaper.url !== currentWallpaper.url && (
            <img
              src={previousWallpaper.url}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
              style={getWallpaperImageStyle(previousWallpaper.transform)}
            />
          )}
          <img
            key={currentWallpaper.id}
            src={currentWallpaper.url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover animate-[fadeIn_700ms_ease-out]"
            style={getWallpaperImageStyle(currentWallpaper.transform)}
          />
          {/* Subtle dark soft-pastel readability scrim */}
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundColor: `rgba(18, 16, 25, ${wallpaperSettings.dimOpacity})`,
            }}
          />
        </div>
      )}

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* First Screen: Matches the calm sketched layout */}
        <section className="relative min-h-dvh w-full flex flex-col items-center justify-between px-6">
          {/* Top Gap + Hazy Transparent Greeting (fades to 100% transparent after 25s until touched directly) */}
          <header className="w-full flex flex-col items-center pt-[max(3.5rem,env(safe-area-inset-top))] sm:pt-16">
            <button
              type="button"
              onClick={resetHeaderHideTimer}
              aria-label={
                isHeaderVisible
                  ? 'Welcome, Musa!'
                  : 'Reveal Welcome, Musa! header'
              }
              className={`hazy-surface rounded-[28px] px-8 sm:px-10 py-4 sm:py-4.5 max-w-[330px] sm:max-w-[380px] w-full text-center cursor-pointer transition-opacity duration-700 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/60 ${
                isHeaderVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <h1 className="text-xl sm:text-2xl font-medium tracking-[0.01em] text-[#f0ecf7]/95 text-balance">
                Welcome, Musa!
              </h1>
            </button>
          </header>

          {/* Intentional Empty Space in the center */}
          <div className="flex-1 w-full" aria-hidden="true" />

          {/* Left Retractable Pinned Pages Rail (Max 4) */}
          <PinnedDock
            isManageOpen={isPinnedManageOpen}
            onOpenManage={() => setIsPinnedManageOpen(true)}
            onCloseManage={() => setIsPinnedManageOpen(false)}
          />

          {/* Right Retractable 3 Fixed Actions Rail */}
          <ActionsDock />

          {/* Quiet bottom scroll-down cue */}
          <div className="pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 z-10">
            <button
              type="button"
              onClick={scrollToDetails}
              aria-label="Scroll down to year planner and life timer"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#766f87] hover:text-[#c9b8e8] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/60"
            >
              <ChevronDown className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>
        </section>

        {/* Scroll-Down Details Section */}
        <section
          id="details"
          aria-label="Personal planner and life timer"
          className="w-full max-w-4xl mx-auto px-5 sm:px-8 pt-6 pb-[max(4rem,env(safe-area-inset-bottom))]"
        >
          <div
            className="w-10 h-px bg-white/10 mx-auto mb-10"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
            <ProgressPlannerCard now={now} />
            <LifeTimerCard now={now} />
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs text-[#9c94ae]">
            <button
              type="button"
              onClick={() => setIsPinnedManageOpen(true)}
              className="min-h-[44px] px-3 hover:text-[#f0ecf7] transition-colors whitespace-nowrap"
            >
              Edit pinned shortcuts
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setIsWallpaperModalOpen(true)}
              className="min-h-[44px] px-3 hover:text-[#f0ecf7] transition-colors whitespace-nowrap"
            >
              {wallpapers.length > 0
                ? `Wallpapers (${wallpapers.length})`
                : 'Wallpapers'}
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="/startpage.html"
              download="index.html"
              className="min-h-[44px] px-3 inline-flex items-center hover:text-[#f0ecf7] transition-colors whitespace-nowrap"
            >
              Download HTML
            </a>
          </div>
        </section>
      </div>

      {/* Wallpaper Folder & Shuffle Timer Sheet */}
      <WallpaperManagerModal
        isOpen={isWallpaperModalOpen}
        onClose={() => setIsWallpaperModalOpen(false)}
        wallpapers={wallpapers}
        activeIndex={
          wallpapers.length > 0 ? activeWallpaperIndex % wallpapers.length : 0
        }
        settings={wallpaperSettings}
        onUpdateSettings={handleUpdateWallpaperSettings}
        onAddFiles={handleAddWallpaperFiles}
        onUpdateWallpaperTransform={handleUpdateWallpaperTransform}
        onRemoveWallpaper={handleRemoveWallpaper}
        onClearUploaded={handleClearUploadedWallpapers}
        onSelectIndex={handleSelectWallpaperIndex}
        onNextNow={advanceWallpaper}
      />
    </main>
  );
}
