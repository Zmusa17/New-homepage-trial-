import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { WallpaperTransform } from '../types';
import {
  DEFAULT_WALLPAPER_TRANSFORM,
  getWallpaperImageStyle,
} from '../utils/wallpaperStore';

interface WallpaperAdjusterModalProps {
  imageUrl: string;
  imageName: string;
  initialTransform?: WallpaperTransform;
  dimOpacity: number;
  onCancel: () => void;
  onApply: (transform: WallpaperTransform) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function WallpaperAdjusterModal({
  imageUrl,
  imageName,
  initialTransform,
  dimOpacity,
  onCancel,
  onApply,
}: WallpaperAdjusterModalProps) {
  const [transform, setTransform] = useState<WallpaperTransform>(
    () => initialTransform ?? DEFAULT_WALLPAPER_TRANSFORM
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Drag & pinch gesture state kept in refs for zero-lag response
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    originOffsetX: 0,
    originOffsetY: 0,
  });

  const pinchState = useRef<{
    active: boolean;
    startDist: number;
    startScale: number;
  }>({
    active: false,
    startDist: 0,
    startScale: 1,
  });

  const transformRef = useRef(transform);
  transformRef.current = transform;

  // Prevent browser pinch-zoom/scroll while interacting with the framing canvas
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        dragState.current.active = false;
        pinchState.current = {
          active: true,
          startDist: getTouchDist(e.touches[0], e.touches[1]),
          startScale: transformRef.current.scale,
        };
      } else if (e.touches.length === 1) {
        pinchState.current.active = false;
        dragState.current = {
          active: true,
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          originOffsetX: transformRef.current.offsetX,
          originOffsetY: transformRef.current.offsetY,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchState.current.active) {
        e.preventDefault();
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        if (pinchState.current.startDist > 0) {
          const nextScale = clamp(
            pinchState.current.startScale * (dist / pinchState.current.startDist),
            1,
            3
          );
          setTransform((prev) => ({ ...prev, scale: Number(nextScale.toFixed(2)) }));
        }
      } else if (e.touches.length === 1 && dragState.current.active) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const dx = e.touches[0].clientX - dragState.current.startX;
        const dy = e.touches[0].clientY - dragState.current.startY;
        const sensitivity = 100 / Math.max(240, Math.min(rect.width, rect.height));
        const nextX = clamp(
          dragState.current.originOffsetX + dx * sensitivity,
          -50,
          50
        );
        const nextY = clamp(
          dragState.current.originOffsetY + dy * sensitivity,
          -50,
          50
        );
        setTransform((prev) => ({
          ...prev,
          offsetX: Math.round(nextX * 10) / 10,
          offsetY: Math.round(nextY * 10) / 10,
        }));
      }
    };

    const onTouchEnd = () => {
      dragState.current.active = false;
      pinchState.current.active = false;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragState.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: transform.offsetX,
      originOffsetY: transform.offsetY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragState.current.active || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    const sensitivity = 100 / Math.max(280, Math.min(rect.width, rect.height));
    setTransform((prev) => ({
      ...prev,
      offsetX:
        Math.round(
          clamp(dragState.current.originOffsetX + dx * sensitivity, -50, 50) * 10
        ) / 10,
      offsetY:
        Math.round(
          clamp(dragState.current.originOffsetY + dy * sensitivity, -50, 50) * 10
        ) / 10,
    }));
  };

  const handleMouseUp = () => {
    dragState.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    const delta = -e.deltaY * 0.0015;
    setTransform((prev) => ({
      ...prev,
      scale: Number(clamp(prev.scale + delta, 1, 3).toFixed(2)),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#14131a] select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Adjust wallpaper zoom and position"
    >
      {/* Full-viewport interactive wallpaper canvas */}
      <div
        ref={stageRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none overflow-hidden"
      >
        <img
          src={imageUrl}
          alt={imageName}
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
          style={getWallpaperImageStyle(transform)}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: `rgba(18, 16, 25, ${dimOpacity})` }}
        />
      </div>

      {/* Subtle live layout guide (shows where header & docks will sit) */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        aria-hidden="true"
      >
        <div className="w-full flex justify-center pt-[max(3.5rem,env(safe-area-inset-top))] sm:pt-16 px-6">
          <div className="rounded-[28px] border border-dashed border-[#f0ecf7]/25 bg-[#14131a]/20 px-8 py-4 max-w-[330px] sm:max-w-[380px] w-full text-center">
            <span className="text-lg sm:text-xl font-medium text-[#f0ecf7]/55">
              Welcome, Musa!
            </span>
          </div>
        </div>

        {/* Ghost left & right dock footprints */}
        <div className="absolute left-0 bottom-[168px] translate-y-1/2 w-[54px] h-[212px] rounded-r-[20px] border border-l-0 border-dashed border-[#f0ecf7]/22 bg-[#14131a]/15" />
        <div className="absolute right-0 bottom-[168px] translate-y-1/2 w-[54px] h-[108px] rounded-l-[20px] border border-r-0 border-dashed border-[#f0ecf7]/22 bg-[#14131a]/15" />
      </div>

      {/* Top hint bar */}
      <div className="pointer-events-none absolute top-[max(1rem,env(safe-area-inset-top))] inset-x-0 z-20 flex justify-center px-4">
        <div className="hazy-surface-strong rounded-full px-4 py-1.5 text-xs text-[#ede9f5]/90">
          Drag to move · Pinch or slide to zoom
        </div>
      </div>

      {/* Bottom floating controls */}
      <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] inset-x-0 z-20 px-4 flex justify-center">
        <div className="hazy-surface-strong w-full max-w-md rounded-3xl p-4 space-y-3.5">
          {/* Zoom slider */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setTransform((prev) => ({
                  ...prev,
                  scale: Number(clamp(prev.scale - 0.15, 1, 3).toFixed(2)),
                }))
              }
              aria-label="Zoom out"
              className="min-w-[36px] min-h-[36px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#a8a1b8] hover:text-[#f0ecf7] flex items-center justify-center"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={100}
              max={300}
              value={Math.round(transform.scale * 100)}
              onChange={(e) =>
                setTransform((prev) => ({
                  ...prev,
                  scale: Number((Number(e.target.value) / 100).toFixed(2)),
                }))
              }
              aria-label="Wallpaper zoom"
              className="flex-1 accent-[#c9b8e8] cursor-pointer"
            />

            <button
              type="button"
              onClick={() =>
                setTransform((prev) => ({
                  ...prev,
                  scale: Number(clamp(prev.scale + 0.15, 1, 3).toFixed(2)),
                }))
              }
              aria-label="Zoom in"
              className="min-w-[36px] min-h-[36px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#a8a1b8] hover:text-[#f0ecf7] flex items-center justify-center"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <span className="w-10 text-right text-xs font-mono-tabular text-[#c9b8e8]">
              {transform.scale.toFixed(1)}x
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] px-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-[#a8a1b8] hover:text-[#f0ecf7] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTransform(DEFAULT_WALLPAPER_TRANSFORM)}
                className="min-h-[42px] px-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-[#a8a1b8] hover:text-[#f0ecf7] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>

              <button
                type="button"
                onClick={() => onApply(transform)}
                className="min-h-[42px] px-4 rounded-2xl bg-[#c9b8e8]/24 hover:bg-[#c9b8e8]/34 border border-[#c9b8e8]/50 text-xs font-semibold text-[#f0ecf7] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                Apply
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
