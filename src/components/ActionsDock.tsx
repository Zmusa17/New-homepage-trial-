import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
} from 'lucide-react';

const STORAGE_KEY_RIGHT_RETRACTED = 'muse_startpage_right_retracted_v1';

function GeminiSparkIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.2c.4 4.9 4.9 9.4 9.8 9.8-4.9.4-9.4 4.9-9.8 9.8-.4-4.9-4.9-9.4-9.8-9.8 4.9-.4 9.4-4.9 9.8-9.8Z" />
    </svg>
  );
}

function DiamondDivider() {
  return (
    <div className="flex items-center justify-center shrink-0" aria-hidden="true">
      <span className="w-1 h-1 rotate-45 border border-[#c9b8e8]/35 bg-[#c9b8e8]/10" />
    </div>
  );
}

export function ActionsDock() {
  const [retracted, setRetracted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_RIGHT_RETRACTED) === 'true';
    } catch {
      return false;
    }
  });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RIGHT_RETRACTED, String(retracted));
    } catch {
      // ignore
    }
  }, [retracted]);

  useEffect(() => {
    if (isSearchOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    setQuery('');
  }, [isSearchOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX > 28 && !retracted) {
      setRetracted(true);
    } else if (deltaX < -28 && retracted) {
      setRetracted(false);
    }
  };

  const handleDirectUrlCheck = (e: React.FormEvent<HTMLFormElement>) => {
    const trimmed = query.trim();
    if (!trimmed) {
      e.preventDefault();
      return;
    }
    if (
      !/\s/.test(trimmed) &&
      /^(https?:\/\/)?[a-z0-9-]+(\.[a-z]{2,})+/i.test(trimmed)
    ) {
      e.preventDefault();
      const target = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      window.location.assign(target);
    }
  };

  return (
    <>
      <aside
        aria-label="Quick actions"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="absolute right-0 bottom-[168px] translate-y-1/2 z-20"
      >
        <div
          className={`flex items-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            retracted ? 'translate-x-[54px]' : 'translate-x-0'
          }`}
        >
          {/* Retractable handle tab — aligned horizontally with left dock tab */}
          <button
            type="button"
            onClick={() => setRetracted((prev) => !prev)}
            aria-expanded={!retracted}
            aria-label={retracted ? 'Expand quick actions' : 'Retract quick actions'}
            className="hazy-surface -mr-px h-[38px] w-[22px] rounded-l-[10px] border-r-0 flex items-center justify-center text-[#a8a1b8] hover:text-[#f0ecf7] transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/70"
          >
            {retracted ? (
              <ChevronsLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
            ) : (
              <ChevronsRight className="w-3.5 h-3.5" strokeWidth={1.8} />
            )}
          </button>

          {/* 2 Fixed Actions rail — exact same icon-to-icon gap as left dock */}
          <div className="hazy-surface w-[54px] rounded-l-[20px] border-r-0 py-2.5 px-2 flex flex-col items-center gap-1.5">
            {/* 1. Search */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search the web"
              title="Search"
              className="shrink-0 w-9 h-9 rounded-[11px] border border-[#b4cde4]/25 bg-[#b4cde4]/12 hover:bg-[#b4cde4]/20 hover:border-[#b4cde4]/55 text-[#d4e6f7] flex items-center justify-center transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b4cde4]/70"
            >
              <Search className="w-4 h-4" strokeWidth={1.8} />
            </button>

            <DiamondDivider />

            {/* 2. Gemini Link */}
            <a
              href="https://gemini.google.com"
              rel="noopener noreferrer"
              aria-label="Open Gemini"
              title="Gemini"
              className="shrink-0 w-9 h-9 rounded-[11px] border border-[#c9b8e8]/28 bg-gradient-to-br from-[#c9b8e8]/18 to-[#b4cde4]/14 hover:from-[#c9b8e8]/28 hover:to-[#b4cde4]/24 hover:border-[#c9b8e8]/55 text-[#e4daf7] flex items-center justify-center transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/70"
            >
              <GeminiSparkIcon className="w-4 h-4" />
            </a>
          </div>
        </div>
      </aside>

      {/* Quick Search Sheet */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-md px-4 pt-20 sm:pt-28"
          role="dialog"
          aria-modal="true"
          aria-labelledby="action-search-title"
          onClick={() => setIsSearchOpen(false)}
        >
          <div
            className="hazy-surface-strong w-full max-w-md rounded-3xl p-5 text-[#f0ecf7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#b4cde4]" />
                <h2
                  id="action-search-title"
                  className="text-sm font-semibold tracking-tight"
                >
                  Quick Search
                </h2>
                <span className="text-xs text-[#766f87]">· Google</span>
              </div>

              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#a8a1b8] hover:text-[#f0ecf7] hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              action="https://www.google.com/search"
              method="GET"
              onSubmit={handleDirectUrlCheck}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="search"
                name="q"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Google or type a URL..."
                className="flex-1 h-12 rounded-2xl bg-white/[0.05] border border-white/10 px-4 text-sm text-[#f0ecf7] placeholder:text-[#766f87] focus:outline-none focus:border-[#c9b8e8]/60"
              />
              <button
                type="submit"
                className="h-12 px-4 rounded-2xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 bg-[#b4cde4]/20 hover:bg-[#b4cde4]/30 border border-[#b4cde4]/40 text-[#d7e8f8]"
              >
                Go
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
