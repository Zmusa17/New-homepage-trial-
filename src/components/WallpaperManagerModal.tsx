import React, { useRef, useState } from 'react';
import {
  Crop,
  FolderOpen,
  ImagePlus,
  Shuffle,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import {
  WallpaperItem,
  WallpaperSettings,
  WallpaperTransform,
} from '../types';
import { getWallpaperImageStyle } from '../utils/wallpaperStore';
import { WallpaperAdjusterModal } from './WallpaperAdjusterModal';

interface WallpaperManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallpapers: WallpaperItem[];
  activeIndex: number;
  settings: WallpaperSettings;
  onUpdateSettings: (next: WallpaperSettings) => void;
  onAddFiles: (
    files: File[],
    initialTransform?: WallpaperTransform
  ) => Promise<void>;
  onUpdateWallpaperTransform: (
    wallpaper: WallpaperItem,
    transform: WallpaperTransform
  ) => Promise<void>;
  onRemoveWallpaper: (id: string) => Promise<void>;
  onClearUploaded: () => Promise<void>;
  onSelectIndex: (index: number) => void;
  onNextNow: () => void;
}

const TIMER_PRESETS: Array<{ label: string; seconds: number }> = [
  { label: 'Manual', seconds: 0 },
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '15m', seconds: 900 },
  { label: '1h', seconds: 3600 },
];

type PendingAdjustTarget =
  | { kind: 'new-file'; file: File; previewUrl: string }
  | { kind: 'existing'; wallpaper: WallpaperItem };

export function WallpaperManagerModal({
  isOpen,
  onClose,
  wallpapers,
  activeIndex,
  settings,
  onUpdateSettings,
  onAddFiles,
  onUpdateWallpaperTransform,
  onRemoveWallpaper,
  onClearUploaded,
  onSelectIndex,
  onNextNow,
}: WallpaperManagerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<PendingAdjustTarget | null>(
    null
  );
  const [customValue, setCustomValue] = useState(() =>
    settings.intervalSeconds > 0 ? String(settings.intervalSeconds) : '60'
  );
  const [customUnit, setCustomUnit] = useState<'s' | 'm'>('s');

  if (!isOpen) return null;

  const uploadedCount = wallpapers.filter((w) => w.source === 'uploaded').length;

  const handleImagePickChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    e.target.value = '';
    if (files.length === 0) return;

    // Selecting a single individual wallpaper opens the phone-style zoom/pan adjuster!
    if (files.length === 1) {
      const file = files[0];
      const previewUrl = URL.createObjectURL(file);
      setAdjustTarget({ kind: 'new-file', file, previewUrl });
      return;
    }

    // Multiple images import straight into the shuffle library
    setIsImporting(true);
    try {
      await onAddFiles(files);
    } finally {
      setIsImporting(false);
    }
  };

  const handleFolderPickChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';

    setIsImporting(true);
    try {
      await onAddFiles(files);
    } finally {
      setIsImporting(false);
    }
  };

  const handleCancelAdjust = () => {
    if (adjustTarget?.kind === 'new-file') {
      URL.revokeObjectURL(adjustTarget.previewUrl);
    }
    setAdjustTarget(null);
  };

  const handleApplyAdjust = async (transform: WallpaperTransform) => {
    if (!adjustTarget) return;
    const current = adjustTarget;
    setAdjustTarget(null);

    if (current.kind === 'new-file') {
      URL.revokeObjectURL(current.previewUrl);
      setIsImporting(true);
      try {
        await onAddFiles([current.file], transform);
      } finally {
        setIsImporting(false);
      }
    } else {
      await onUpdateWallpaperTransform(current.wallpaper, transform);
    }
  };

  const applyCustomTimer = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customValue);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const seconds = Math.max(
      5,
      Math.round(customUnit === 'm' ? parsed * 60 : parsed)
    );
    onUpdateSettings({ ...settings, intervalSeconds: seconds });
  };

  const formatInterval = (seconds: number): string => {
    if (seconds <= 0) return 'Manual';
    if (seconds < 60) return `${seconds}s`;
    if (seconds % 3600 === 0) return `${seconds / 3600}h`;
    if (seconds % 60 === 0) return `${seconds / 60}m`;
    return `${seconds}s`;
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallpaper-modal-title"
        onClick={onClose}
      >
        <div
          className="hazy-surface-strong w-full max-w-lg max-h-[86dvh] overflow-y-auto no-scrollbar rounded-3xl p-5 sm:p-6 text-[#f0ecf7]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-baseline gap-2">
              <h2
                id="wallpaper-modal-title"
                className="text-base font-semibold tracking-tight"
              >
                Wallpapers
              </h2>
              <span className="text-xs text-[#766f87] font-mono-tabular">
                {wallpapers.length} loaded
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close wallpapers"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#a8a1b8] hover:text-[#f0ecf7] hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Hidden multi-file & folder inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleImagePickChange}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            accept="image/*"
            multiple
            {...({ webkitdirectory: '', directory: '' } as Record<
              string,
              string
            >)}
            onChange={handleFolderPickChange}
            className="hidden"
          />

          {/* Import Buttons */}
          <div className="grid grid-cols-2 gap-2.5 mb-2.5">
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] rounded-2xl border border-[#c9b8e8]/30 bg-[#c9b8e8]/14 hover:bg-[#c9b8e8]/22 text-xs font-medium text-[#ede6fa] flex items-center justify-center gap-2 transition-colors whitespace-nowrap px-3 disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 shrink-0" />
              {isImporting ? 'Adding...' : 'Pick Image(s)'}
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => folderInputRef.current?.click()}
              className="min-h-[44px] rounded-2xl border border-[#b5d6c5]/30 bg-[#b5d6c5]/14 hover:bg-[#b5d6c5]/22 text-xs font-medium text-[#d7efe3] flex items-center justify-center gap-2 transition-colors whitespace-nowrap px-3 disabled:opacity-50"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              Pick Folder
            </button>
          </div>

          <p className="text-[11px] text-[#766f87] leading-relaxed mb-5">
            Picking 1 image lets you zoom and position it for your screen before
            applying. You can also drop images into{' '}
            <span className="font-mono-tabular text-[#a8a1b8]">
              src/wallpapers/
            </span>
            .
          </p>

          {/* Playback & Shuffle Controls */}
          <div className="space-y-4 border-t border-white/8 pt-4 mb-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#f0ecf7]">
                  Show Wallpaper
                </div>
                <div className="text-xs text-[#766f87]">
                  Turn off to use the default dark pastel backdrop
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                onClick={() =>
                  onUpdateSettings({ ...settings, enabled: !settings.enabled })
                }
                className={`min-h-[34px] px-3.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  settings.enabled
                    ? 'bg-[#b5d6c5]/20 border-[#b5d6c5]/45 text-[#d7efe3]'
                    : 'bg-white/[0.04] border-white/10 text-[#a8a1b8]'
                }`}
              >
                {settings.enabled ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Shuffle className="w-3.5 h-3.5 text-[#c9b8e8]" />
                <span className="text-sm font-medium text-[#f0ecf7]">
                  Order
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, shuffle: true })
                  }
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.shuffle
                      ? 'bg-[#c9b8e8]/22 text-[#f0ecf7]'
                      : 'text-[#a8a1b8] hover:text-[#f0ecf7]'
                  }`}
                >
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, shuffle: false })
                  }
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    !settings.shuffle
                      ? 'bg-[#c9b8e8]/22 text-[#f0ecf7]'
                      : 'text-[#a8a1b8] hover:text-[#f0ecf7]'
                  }`}
                >
                  In Order
                </button>
              </div>
            </div>

            {/* Timer Interval */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-sm font-medium text-[#f0ecf7]">
                  Shuffle Timer
                </span>
                <span className="text-xs font-mono-tabular text-[#c9b8e8]">
                  Every {formatInterval(settings.intervalSeconds)}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {TIMER_PRESETS.map((preset) => {
                  const active = settings.intervalSeconds === preset.seconds;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          intervalSeconds: preset.seconds,
                        })
                      }
                      className={`px-3 min-h-[34px] rounded-xl text-xs font-mono-tabular border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#c9b8e8]/22 border-[#c9b8e8]/50 text-[#f0ecf7]'
                          : 'bg-white/[0.03] border-white/10 text-[#a8a1b8] hover:text-[#f0ecf7]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom interval form */}
              <form
                onSubmit={applyCustomTimer}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min={5}
                  max={86400}
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  aria-label="Custom timer amount"
                  className="w-24 h-9 rounded-xl bg-white/[0.04] border border-white/10 px-3 text-xs font-mono-tabular text-[#f0ecf7] focus:outline-none focus:border-[#c9b8e8]/60"
                />
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white/[0.04] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setCustomUnit('s')}
                    className={`px-2.5 h-8 rounded-lg text-xs font-mono-tabular ${
                      customUnit === 's'
                        ? 'bg-white/12 text-[#f0ecf7]'
                        : 'text-[#a8a1b8]'
                    }`}
                  >
                    sec
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomUnit('m')}
                    className={`px-2.5 h-8 rounded-lg text-xs font-mono-tabular ${
                      customUnit === 'm'
                        ? 'bg-white/12 text-[#f0ecf7]'
                        : 'text-[#a8a1b8]'
                    }`}
                  >
                    min
                  </button>
                </div>
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-[#f0ecf7] transition-colors whitespace-nowrap"
                >
                  Set
                </button>
              </form>
            </div>

            {/* Backdrop Dim Slider */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="wallpaper-dim-slider"
                  className="text-sm font-medium text-[#f0ecf7]"
                >
                  Backdrop Dim
                </label>
                <span className="text-xs font-mono-tabular text-[#a8a1b8]">
                  {Math.round(settings.dimOpacity * 100)}%
                </span>
              </div>
              <input
                id="wallpaper-dim-slider"
                type="range"
                min={15}
                max={85}
                value={Math.round(settings.dimOpacity * 100)}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    dimOpacity: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#c9b8e8] cursor-pointer"
              />
            </div>
          </div>

          {/* Wallpaper Library Grid */}
          <div className="border-t border-white/8 pt-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-[#a8a1b8]">
                Wallpaper Library
              </span>
              <div className="flex items-center gap-3">
                {wallpapers.length > 1 && (
                  <button
                    type="button"
                    onClick={onNextNow}
                    className="inline-flex items-center gap-1.5 text-xs text-[#c9b8e8] hover:text-[#f0ecf7] transition-colors whitespace-nowrap min-h-[32px]"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Next Now
                  </button>
                )}
                {uploadedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void onClearUploaded()}
                    className="text-xs text-[#766f87] hover:text-[#e8c3b9] transition-colors whitespace-nowrap min-h-[32px]"
                  >
                    Clear Uploaded
                  </button>
                )}
              </div>
            </div>

            {wallpapers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 py-7 px-4 text-center text-xs text-[#766f87]">
                No wallpapers added yet. Pick an image to frame it or choose a
                folder to shuffle.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {wallpapers.map((item, idx) => {
                  const isActive = idx === activeIndex && settings.enabled;
                  return (
                    <div
                      key={item.id}
                      className={`relative group rounded-2xl overflow-hidden aspect-[3/4] border transition-colors ${
                        isActive
                          ? 'border-[#c9b8e8] ring-1 ring-[#c9b8e8]/60'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectIndex(idx)}
                        aria-label={`Use wallpaper ${item.name}`}
                        className="w-full h-full block focus-visible:outline-none overflow-hidden"
                      >
                        <img
                          src={item.url}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          style={getWallpaperImageStyle(item.transform)}
                        />
                      </button>

                      {/* Adjust / Zoom Framing Button */}
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustTarget({ kind: 'existing', wallpaper: item })
                        }
                        aria-label={`Adjust zoom and framing for ${item.name}`}
                        title="Adjust zoom & position"
                        className="absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-[#f0ecf7] flex items-center justify-center transition-colors"
                      >
                        <Crop className="w-3.5 h-3.5" />
                      </button>

                      {item.source === 'uploaded' && (
                        <button
                          type="button"
                          onClick={() => void onRemoveWallpaper(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-[#f0ecf7] flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2 py-1.5 text-[10px] text-[#f0ecf7]/90 truncate">
                        {item.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Individual Wallpaper Zoom/Pan Adjuster */}
      {adjustTarget && (
        <WallpaperAdjusterModal
          imageUrl={
            adjustTarget.kind === 'new-file'
              ? adjustTarget.previewUrl
              : adjustTarget.wallpaper.url
          }
          imageName={
            adjustTarget.kind === 'new-file'
              ? adjustTarget.file.name
              : adjustTarget.wallpaper.name
          }
          initialTransform={
            adjustTarget.kind === 'existing'
              ? adjustTarget.wallpaper.transform
              : undefined
          }
          dimOpacity={settings.dimOpacity}
          onCancel={handleCancelAdjust}
          onApply={(transform) => void handleApplyAdjust(transform)}
        />
      )}
    </>
  );
}
