/**
 * Phone Space Why engine: turns a list of photos and videos into groups of
 * things that are usually safe to clear, biggest first. Pure functions only.
 * It never deletes anything and never selects anything for the person.
 */
import { estimateBytes } from './estimate.ts';
import type { Group, GroupId, MediaItem, Report } from './types.ts';

export type { Group, GroupId, MediaItem, Report } from './types.ts';

const DAY = 24 * 60 * 60 * 1000;

export interface ScanOptions {
  /** "Now", so tests are repeatable. */
  nowMs?: number;
  /** Screenshots older than this many days are suggested. */
  oldScreenshotDays?: number;
  /** A video at least this big, or this long, is a "big video". */
  bigVideoBytes?: number;
  bigVideoSeconds?: number;
  /** Photos taken this close together with the same size count as look-alikes. */
  burstWindowMs?: number;
}

const DEFAULTS = {
  oldScreenshotDays: 30,
  bigVideoBytes: 150 * 1024 * 1024,
  bigVideoSeconds: 180,
  burstWindowMs: 2000,
};

/** Screenshots on Android are only recognisable by name. */
export function looksLikeScreenshot(item: MediaItem): boolean {
  return item.isScreenshot || (item.kind === 'photo' && /screenshot|screen_shot|scrnshot/i.test(item.filename));
}

export function looksLikeScreenRecording(item: MediaItem): boolean {
  return item.isScreenRecording || (item.kind === 'video' && /screen[_ -]?record|screenrecording|rpreplay/i.test(item.filename));
}

/** WhatsApp, Telegram and similar save every received photo and video into the gallery. */
export function looksLikeChatMedia(item: MediaItem): boolean {
  return /^(IMG|VID|AUD|PTT)-\d{8}-WA\d+/i.test(item.filename) || /^photo_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}/i.test(item.filename) || /^video_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}/i.test(item.filename);
}

/** "IMG_1234 (1).jpg", "IMG_1234-1.jpg", "IMG_1234 copy.jpg" all have the stem "img_1234". */
export function copyStem(filename: string): string {
  return filename
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/(\s*\(\d+\)|[-_ ]copy(\s*\d+)?|\s+copy(\s*\d+)?)$/, '')
    .trim();
}

/**
 * Groups photos that are probably the same picture: taken within a couple of
 * seconds at the same size (bursts, double taps), or saved twice under the
 * same name. In each group the first one is kept, favourites are never
 * suggested, and the rest are suggested.
 */
export function lookAlikeGroups(photos: MediaItem[], windowMs: number): MediaItem[][] {
  const groups: MediaItem[][] = [];
  const used = new Set<string>();

  // Same name, same size.
  const byStem = new Map<string, MediaItem[]>();
  for (const p of photos) {
    const key = `${copyStem(p.filename)}|${p.width}x${p.height}`;
    const list = byStem.get(key) ?? [];
    list.push(p);
    byStem.set(key, list);
  }
  for (const list of byStem.values()) {
    if (list.length > 1) {
      groups.push(sortByTime(list));
      list.forEach((p) => used.add(p.id));
    }
  }

  // Taken a moment apart, same size, not screenshots. Each size is swept on its own,
  // so a photo of another size taken in between does not split a burst.
  const bySize = new Map<string, MediaItem[]>();
  for (const p of photos) {
    if (used.has(p.id) || p.createdMs <= 0 || looksLikeScreenshot(p)) continue;
    const key = `${p.width}x${p.height}`;
    const list = bySize.get(key) ?? [];
    list.push(p);
    bySize.set(key, list);
  }
  for (const list of bySize.values()) {
    let current: MediaItem[] = [];
    for (const p of sortByTime(list)) {
      const prev = current[current.length - 1];
      if (prev && p.createdMs - prev.createdMs <= windowMs) {
        current.push(p);
      } else {
        if (current.length > 1) groups.push(current);
        current = [p];
      }
    }
    if (current.length > 1) groups.push(current);
  }
  return groups;
}

function sortByTime(items: MediaItem[]): MediaItem[] {
  return [...items].sort((a, b) => a.createdMs - b.createdMs || a.filename.localeCompare(b.filename));
}

const TEXT: Record<GroupId, { title: string; why: string }> = {
  'big-videos': {
    title: 'Big videos',
    why: 'A few long videos often take more space than thousands of photos. Keep the ones you love, or move them to a computer or cloud first.',
  },
  'look-alike': {
    title: 'Look-alike photos',
    why: 'Photos taken a moment apart, or saved twice. The first of each set is kept; check the rest before deleting.',
  },
  'old-screenshots': {
    title: 'Old screenshots',
    why: 'Screenshots older than a month are rarely needed again: codes, tickets and receipts that have done their job.',
  },
  'screen-recordings': {
    title: 'Screen recordings',
    why: 'Screen recordings are large for their length and usually made for one-time use.',
  },
  'chat-media': {
    title: 'Saved from chat apps',
    why: 'WhatsApp and Telegram save every photo and video you receive. Many are memes and forwards you never meant to keep.',
  },
};

export function scan(items: MediaItem[], options: ScanOptions = {}): Report {
  const o = { ...DEFAULTS, ...options };
  const now = options.nowMs ?? Date.now();
  const size = new Map(items.map((i) => [i.id, estimateBytes(i)] as const));
  const bytesOf = (ids: Iterable<string>) => {
    let sum = 0;
    for (const id of ids) sum += size.get(id) ?? 0;
    return sum;
  };

  const photos = items.filter((i) => i.kind === 'photo');
  const videos = items.filter((i) => i.kind === 'video');
  const groups: Group[] = [];
  const add = (id: GroupId, list: MediaItem[], suggested: MediaItem[]) => {
    if (list.length === 0) return;
    const ids = suggested.filter((i) => !i.isFavorite).map((i) => i.id);
    groups.push({ id, ...TEXT[id], items: list, suggestedIds: ids, bytes: bytesOf(ids) });
  };

  const big = videos
    .filter((v) => (size.get(v.id) ?? 0) >= o.bigVideoBytes || v.durationSec >= o.bigVideoSeconds)
    .sort((a, b) => (size.get(b.id) ?? 0) - (size.get(a.id) ?? 0));
  // Big videos are worth looking at, but whether to delete one is personal: suggest none.
  if (big.length) groups.push({ id: 'big-videos', ...TEXT['big-videos'], items: big, suggestedIds: [], bytes: bytesOf(big.map((v) => v.id)) });

  const sets = lookAlikeGroups(photos, o.burstWindowMs);
  add('look-alike', sets.flat(), sets.flatMap((set) => set.slice(1)));

  const oldShots = photos.filter((p) => looksLikeScreenshot(p) && p.createdMs > 0 && now - p.createdMs > o.oldScreenshotDays * DAY);
  add('old-screenshots', sortByTime(oldShots), oldShots);

  const recordings = videos.filter(looksLikeScreenRecording);
  add('screen-recordings', recordings, recordings);

  const chat = items.filter(looksLikeChatMedia);
  add('chat-media', sortByTime(chat), chat);

  groups.sort((a, b) => b.bytes - a.bytes);

  const suggested = new Set(groups.flatMap((g) => g.suggestedIds));
  return {
    scannedPhotos: photos.length,
    scannedVideos: videos.length,
    totalBytes: bytesOf(items.map((i) => i.id)),
    freeableBytes: bytesOf(suggested),
    groups,
  };
}
