export type PastelTone = 'lavender' | 'sage' | 'peach' | 'sky' | 'butter';

export interface PinnedPage {
  id: string;
  label: string;
  url: string;
  shortLabel: string;
  tone: PastelTone;
}

export interface CountdownToTwenty {
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
  reached: boolean;
}

export interface PeriodProgress {
  title: string;
  subtitle: string;
  percent: number;
  elapsedUnits: number;
  totalUnits: number;
  remainingUnits: number;
  unitLabel: string;
}

export interface WallpaperTransform {
  scale: number; // 1 to 3
  offsetX: number; // percentage offset -50 to 50
  offsetY: number; // percentage offset -50 to 50
}

export interface WallpaperItem {
  id: string;
  name: string;
  url: string;
  source: 'folder' | 'uploaded';
  transform?: WallpaperTransform;
}

export interface WallpaperSettings {
  enabled: boolean;
  shuffle: boolean;
  intervalSeconds: number; // 0 means manual only
  dimOpacity: number; // 0.15 to 0.85
}

