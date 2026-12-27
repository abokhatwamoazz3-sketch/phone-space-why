/**
 * A made-up photo library for the web preview and screenshots, where there is
 * no real photo library to read. Clearly labelled as sample data in the app.
 */
import type { MediaItem } from '../engine/scan';

const DAY = 86_400_000;

export function demoLibrary(now = Date.now()): MediaItem[] {
  const items: MediaItem[] = [];
  let n = 0;
  const add = (p: Partial<MediaItem> & Pick<MediaItem, 'filename' | 'kind'>) =>
    items.push({
      id: `demo-${n++}`,
      width: 3024,
      height: 4032,
      durationSec: 0,
      createdMs: now - 10 * DAY,
      isScreenshot: false,
      isScreenRecording: false,
      isFavorite: false,
      ...p,
    });
  for (let i = 0; i < 240; i++) add({ filename: `IMG_${1000 + i}.HEIC`, kind: 'photo', createdMs: now - i * 3 * DAY });
  for (let b = 0; b < 12; b++) {
    const t = now - (b * 5 + 2) * DAY;
    for (let k = 0; k < 4; k++) add({ filename: `IMG_${2000 + b * 4 + k}.HEIC`, kind: 'photo', createdMs: t + k * 400 });
  }
  for (let i = 0; i < 85; i++) add({ filename: `Screenshot_${i}.png`, kind: 'photo', width: 1170, height: 2532, isScreenshot: true, createdMs: now - (20 + i * 4) * DAY });
  for (let i = 0; i < 160; i++) add({ filename: `IMG-2026${String(1 + (i % 12)).padStart(2, '0')}15-WA${String(i).padStart(4, '0')}.jpg`, kind: 'photo', width: 1280, height: 960, createdMs: now - i * DAY });
  add({ filename: 'IMG_4410.MOV', kind: 'video', width: 2160, height: 3840, durationSec: 312, createdMs: now - 90 * DAY });
  add({ filename: 'IMG_4512.MOV', kind: 'video', width: 1080, height: 1920, durationSec: 640, createdMs: now - 40 * DAY });
  add({ filename: 'IMG_4620.MOV', kind: 'video', width: 2160, height: 3840, durationSec: 95, createdMs: now - 12 * DAY, isFavorite: true });
  for (let i = 0; i < 30; i++) add({ filename: `IMG_${5000 + i}.MOV`, kind: 'video', width: 1080, height: 1920, durationSec: 12 + i, createdMs: now - i * 6 * DAY });
  for (let i = 0; i < 6; i++) add({ filename: `RPReplay_Final${1700000000 + i}.MP4`, kind: 'video', width: 1170, height: 2532, durationSec: 45 + i * 20, isScreenRecording: true, createdMs: now - i * 15 * DAY });
  return items;
}
