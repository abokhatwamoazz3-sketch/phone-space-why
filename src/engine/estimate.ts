/**
 * The phone does not tell apps how big each photo or video file is, so sizes
 * are estimated from what it does tell us: pixels, length and file type.
 * Numbers are rounded on screen and always shown as "about".
 */
import type { MediaItem } from './types.ts';

const MB = 1024 * 1024;

/** Bytes per pixel for common photo formats, from typical phone camera output. */
const PHOTO_BPP: Record<string, number> = {
  heic: 0.22,
  heif: 0.22,
  jpg: 0.38,
  jpeg: 0.38,
  png: 0.65,
  webp: 0.2,
  gif: 0.3,
  dng: 2.5,
};

/** Video bitrate in megabits per second by frame height. Phones record H.264/HEVC around these rates. */
function videoMbps(item: MediaItem): number {
  const h = Math.min(item.width, item.height) || 1080;
  const base = h >= 2000 ? 45 : h >= 1000 ? 14 : h >= 700 ? 6 : h >= 400 ? 2.5 : 1.2;
  return item.isScreenRecording ? Math.min(base, 8) : base;
}

export function extension(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename);
  return m ? m[1].toLowerCase() : '';
}

export function estimateBytes(item: MediaItem): number {
  if (item.kind === 'video') {
    const seconds = Math.max(item.durationSec, 1);
    return Math.round((videoMbps(item) * 1_000_000 * seconds) / 8);
  }
  const pixels = Math.max(item.width * item.height, 1);
  const bpp = PHOTO_BPP[extension(item.filename)] ?? (item.isScreenshot ? 0.65 : 0.3);
  // Small images (stickers, memes) carry fixed overhead; very small numbers would look wrong.
  return Math.max(Math.round(pixels * bpp), 40 * 1024);
}

/** "about 1.2 GB", "about 350 MB". Rounds so the number never looks more exact than it is. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * MB) {
    const gb = bytes / (1024 * MB);
    return `${gb >= 10 ? Math.round(gb) : gb.toFixed(1)} GB`;
  }
  if (bytes >= MB) {
    const mb = bytes / MB;
    return `${mb >= 100 ? Math.round(mb / 10) * 10 : Math.max(1, Math.round(mb))} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
