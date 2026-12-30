import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PastelTone, PinnedPage } from '../types';

const STORAGE_KEY_PAGES = 'muse_startpage_pinned_v1';
const STORAGE_KEY_RETRACTED = 'muse_startpage_left_retracted_v1';
export const MAX_PINNED_PAGES = 4;

const DEFAULT_PAGES: PinnedPage[] = [
  {
    id: 'yt',
    label: 'YouTube',
    url: 'https://www.youtube.com',
    shortLabel: 'YT',
    tone: 'peach',
  },
  {
    id: 'gh',
    label: 'GitHub',
    url: 'https://github.com',
    shortLabel: 'GH',
    tone: 'lavender',
  },
  {
    id: 'rd',
    label: 'Reddit',
    url: 'https://www.reddit.com',
    shortLabel: 'RD',
    tone: 'butter',
  },
  {
    id: 'sp',
    label: 'Spotify',
    url: 'https://open.spotify.com',
    shortLabel: 'SP',
    tone: 'sage',
  },
];

const TONE_STYLES: Record<
  PastelTone,
  { ring: string; bg: string; text: string; swatch: string }
> = {
  lavender: {
    ring: 'border-[#c9b8e8]/25 hover:border-[#c9b8e8]/55',
    bg: 'bg-[#c9b8e8]/12 hover:bg-[#c9b8e8]/20',
    text: 'text-[#dfd3f5]',
    swatch: 'bg-[#c9b8e8]',
  },
  sage: {
    ring: 'border-[#b5d6c5]/25 hover:border-[#b5d6c5]/55',
    bg: 'bg-[#b5d6c5]/12 hover:bg-[#b5d6c5]/20',
    text: 'text-[#d2ebde]',
    swatch: 'bg-[#b5d6c5]',
  },
  peach: {
    ring: 'border-[#e8c3b9]/25 hover:border-[#e8c3b9]/55',
    bg: 'bg-[#e8c3b9]/12 hover:bg-[#e8c3b9]/20',
    text: 'text-[#f3dad3]',
    swatch: 'bg-[#e8c3b9]',
  },
  sky: {
    ring: 'border-[#b4cde4]/25 hover:border-[#b4cde4]/55',
    bg: 'bg-[#b4cde4]/12 hover:bg-[#b4cde4]/20',
    text: 'text-[#d2e4f5]',
    swatch: 'bg-[#b4cde4]',
  },
  butter: {
    ring: 'border-[#e6dbb3]/25 hover:border-[#e6dbb3]/55',
    bg: 'bg-[#e6dbb3]/12 hover:bg-[#e6dbb3]/20',
    text: 'text-[#f2ead0]',
    swatch: 'bg-[#e6dbb3]',
  },
};

const TONES: PastelTone[] = ['lavender', 'sage', 'peach', 'sky', 'butter'];

function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function makeShortLabel(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'LN';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function DiamondDivider() {
  return (
    <div className="flex items-center justify-center shrink-0" aria-hidden="true">
      <span className="w-1 h-1 rotate-45 border border-[#c9b8e8]/35 bg-[#c9b8e8]/10" />
    </div>
  );
}

interface PinnedDockProps {
  isManageOpen: boolean;
  onOpenManage: () => void;
  onCloseManage: () => void;
}

export function PinnedDock({
  isManageOpen,
  onOpenManage,
  onCloseManage,
}: PinnedDockProps) {
  const [pages, setPages] = useState<PinnedPage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PAGES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, MAX_PINNED_PAGES);
        }
      }
    } catch {
      // fallback to defaults
    }
    return DEFAULT_PAGES;
  });

  const [retracted, setRetracted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_RETRACTED) === 'true';
    } catch {
      return false;
    }
  });

  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newTone, setNewTone] = useState<PastelTone>('lavender');
  const [formError, setFormError] = useState('');

  const touchStartX = useRef<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const didLongPress = useRef(false);

  const isAtMax = pages.length >= MAX_PINNED_PAGES;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_PAGES,
        JSON.stringify(pages.slice(0, MAX_PINNED_PAGES))
      );
    } catch {
      // ignore storage quota errors
    }
  }, [pages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RETRACTED, String(retracted));
    } catch {
      // ignore
    }
  }, [retracted]);

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleTilePointerDown = () => {
    didLongPress.current = false;
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      didLongPress.current = true;
      onOpenManage();
    }, 480);
  };

  const handleTileClick = (e: React.MouseEvent) => {
    clearLongPress();
    if (didLongPress.current) {
      e.preventDefault();
      didLongPress.current = false;
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    clearLongPress();
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX < -28 && !retracted) {
      setRetracted(true);
    } else if (deltaX > 28 && retracted) {
      setRetracted(false);
    }
  };

  const handleAddPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAtMax) {
      setFormError(`Maximum of ${MAX_PINNED_PAGES} shortcuts allowed.`);
      return;
    }

    const label = newLabel.trim();
    const validUrl = sanitizeUrl(newUrl);

    if (!label) {
      setFormError('Enter a name for this shortcut.');
      return;
    }
    if (!validUrl) {
      setFormError('Enter a valid web address (e.g. notion.so).');
      return;
    }

    const entry: PinnedPage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      url: validUrl,
      shortLabel: makeShortLabel(label),
      tone: newTone,
    };

    setPages((prev) => [...prev, entry].slice(0, MAX_PINNED_PAGES));
    setNewLabel('');
    setNewUrl('');
    setFormError('');
  };

  const handleRemovePage = (id: string) => {
    setPages((prev) => prev.filter((item) => item.id !== id));
    if (formError) setFormError('');
  };

  // Build visible slots (up to 4 max; show single '+' slot only when < 4)
  const visibleItems: Array<{ type: 'page'; page: PinnedPage } | { type: 'add' }> = [
    ...pages.slice(0, MAX_PINNED_PAGES).map((page) => ({
      type: 'page' as const,
      page,
    })),
    ...(pages.length < MAX_PINNED_PAGES ? [{ type: 'add' as const }] : []),
  ];

  return (
    <>
      <aside
        aria-label="Pinned pages"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="absolute left-0 bottom-[168px] translate-y-1/2 z-20"
      >
        <div
          className={`flex items-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            retracted ? '-translate-x-[54px]' : 'translate-x-0'
          }`}
        >
          {/* Left vertical rail — uniform icon gap matching right dock */}
          <div
            className="hazy-surface w-[54px] rounded-r-[20px] border-l-0 py-2.5 px-2 flex flex-col items-center gap-1.5"
            role="list"
          >
            {visibleItems.map((item, idx) => (
              <React.Fragment key={item.type === 'page' ? item.page.id : 'add-slot'}>
                {idx > 0 && <DiamondDivider />}
                {item.type === 'page' ? (
                  <a
                    href={item.page.url}
                    rel="noopener noreferrer"
                    role="listitem"
                    title={`${item.page.label} (hold to edit)`}
                    aria-label={item.page.label}
                    onPointerDown={handleTilePointerDown}
                    onPointerUp={clearLongPress}
                    onPointerLeave={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onOpenManage();
                    }}
                    onClick={handleTileClick}
                    className={`shrink-0 w-9 h-9 rounded-[11px] border flex items-center justify-center text-[11px] font-semibold tracking-wide transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/70 ${
                      (TONE_STYLES[item.page.tone] ?? TONE_STYLES.lavender).ring
                    } ${
                      (TONE_STYLES[item.page.tone] ?? TONE_STYLES.lavender).bg
                    } ${
                      (TONE_STYLES[item.page.tone] ?? TONE_STYLES.lavender).text
                    }`}
                  >
                    {item.page.shortLabel}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenManage}
                    aria-label="Add pinned page"
                    title="Add pinned page"
                    className="shrink-0 w-9 h-9 rounded-[11px] border border-dashed border-[#ede9f5]/20 bg-white/[0.03] hover:bg-white/[0.08] hover:border-[#ede9f5]/40 text-[#a8a1b8] hover:text-[#f0ecf7] flex items-center justify-center transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/70"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                  </button>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Retractable pull handle tab — aligned horizontally with right dock tab */}
          <button
            type="button"
            onClick={() => setRetracted((prev) => !prev)}
            aria-expanded={!retracted}
            aria-label={retracted ? 'Expand pinned pages' : 'Retract pinned pages'}
            className="hazy-surface -ml-px h-[38px] w-[22px] rounded-r-[10px] border-l-0 flex items-center justify-center text-[#a8a1b8] hover:text-[#f0ecf7] transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9b8e8]/70"
          >
            {retracted ? (
              <ChevronsRight className="w-3.5 h-3.5" strokeWidth={1.8} />
            ) : (
              <ChevronsLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </aside>

      {/* Manage Pinned Pages Sheet */}
      {isManageOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pinned-modal-title"
          onClick={onCloseManage}
        >
          <div
            className="hazy-surface-strong w-full max-w-md rounded-3xl p-5 sm:p-6 text-[#f0ecf7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-5">
              <div className="flex items-baseline gap-2">
                <h2
                  id="pinned-modal-title"
                  className="text-base font-semibold tracking-tight"
                >
                  Pinned Shortcuts
                </h2>
                <span className="text-xs text-[#766f87] font-mono-tabular">
                  {pages.length}/{MAX_PINNED_PAGES}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseManage}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#a8a1b8] hover:text-[#f0ecf7] hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isAtMax ? (
              <p className="text-xs text-[#a8a1b8] mb-5 leading-relaxed">
                You have reached the maximum of {MAX_PINNED_PAGES} pinned
                shortcuts. Remove one below to add a new link.
              </p>
            ) : (
              <form onSubmit={handleAddPage} className="space-y-3 mb-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => {
                      setNewLabel(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Name (e.g. Notion)"
                    maxLength={24}
                    className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 text-sm text-[#f0ecf7] placeholder:text-[#766f87] focus:outline-none focus:border-[#c9b8e8]/60"
                  />
                  <input
                    type="text"
                    inputMode="url"
                    value={newUrl}
                    onChange={(e) => {
                      setNewUrl(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="URL (e.g. notion.so)"
                    className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 text-sm text-[#f0ecf7] placeholder:text-[#766f87] focus:outline-none focus:border-[#c9b8e8]/60"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div
                    className="flex items-center gap-2"
                    role="radiogroup"
                    aria-label="Pastel color"
                  >
                    {TONES.map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        role="radio"
                        aria-checked={newTone === tone}
                        aria-label={tone}
                        onClick={() => setNewTone(tone)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                          newTone === tone
                            ? 'ring-2 ring-[#f0ecf7]/80 ring-offset-2 ring-offset-[#1c1a24] scale-105'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full ${TONE_STYLES[tone].swatch}`}
                        />
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-[#c9b8e8]/22 hover:bg-[#c9b8e8]/32 border border-[#c9b8e8]/40 text-xs font-semibold text-[#ede6fa] transition-colors whitespace-nowrap shrink-0"
                  >
                    Add Link
                  </button>
                </div>

                {formError && (
                  <p className="text-xs text-[#e8c3b9]" role="alert">
                    {formError}
                  </p>
                )}
              </form>
            )}

            <div className="border-t border-white/8 pt-4 space-y-2">
              {pages.length === 0 ? (
                <p className="text-xs text-[#766f87] py-4 text-center">
                  No pinned shortcuts yet. Add up to {MAX_PINNED_PAGES} links
                  above.
                </p>
              ) : (
                pages.map((page) => {
                  const style = TONE_STYLES[page.tone] ?? TONE_STYLES.lavender;
                  return (
                    <div
                      key={page.id}
                      className="flex items-center justify-between gap-3 py-1.5 px-2 rounded-xl hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-[10px] border shrink-0 flex items-center justify-center text-[11px] font-semibold ${style.ring} ${style.bg} ${style.text}`}
                        >
                          {page.shortLabel}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#f0ecf7] truncate">
                            {page.label}
                          </div>
                          <div className="text-xs text-[#766f87] truncate">
                            {page.url.replace(/^https?:\/\//, '')}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePage(page.id)}
                        aria-label={`Remove ${page.label}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#766f87] hover:text-[#e8c3b9] hover:bg-white/5 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
