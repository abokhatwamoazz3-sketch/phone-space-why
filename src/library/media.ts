/**
 * The only file that talks to the phone's photo library. Everything else
 * works on plain MediaItem objects, so it can be tested anywhere.
 */
import { Asset, MediaSubtype, MediaType, Query, requestPermissionsAsync, type AssetMetadata } from 'expo-media-library';
import type { MediaItem } from '../engine/scan';

export type Access = 'all' | 'limited' | 'denied';

/** Asks for photo and video access. Never deletes or changes anything. */
export async function askForAccess(): Promise<Access> {
  const r = await requestPermissionsAsync(false, ['photo', 'video']);
  if (!r.granted) return 'denied';
  return r.accessPrivileges === 'limited' ? 'limited' : 'all';
}

export function toItem(m: AssetMetadata): MediaItem | null {
  if (m.mediaType !== MediaType.IMAGE && m.mediaType !== MediaType.VIDEO) return null;
  const subtypes = m.mediaSubtypes ?? [];
  return {
    id: m.id,
    filename: m.filename ?? '',
    kind: m.mediaType === MediaType.VIDEO ? 'video' : 'photo',
    width: m.width ?? 0,
    height: m.height ?? 0,
    durationSec: m.duration ?? 0,
    createdMs: m.creationTime ?? 0,
    isScreenshot: subtypes.includes(MediaSubtype.SCREENSHOT),
    isScreenRecording: subtypes.includes(MediaSubtype.SCREEN_RECORDING),
    isFavorite: m.isFavorite,
  };
}

/** Reads facts about every photo and video, in pages, reporting progress. */
export async function readLibrary(onProgress: (count: number) => void): Promise<MediaItem[]> {
  const PAGE = 2000;
  const out: MediaItem[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await new Query().limit(PAGE).offset(offset).exeForMetadata();
    for (const m of page) {
      const item = toItem(m);
      if (item) out.push(item);
    }
    onProgress(out.length);
    if (page.length < PAGE) break;
  }
  return out;
}

/** A displayable address for a thumbnail. */
export function thumbnailUri(id: string): Promise<string> {
  return new Asset(id).getUri();
}

/**
 * Deletes the chosen items. The phone shows its own confirmation, and on
 * iPhone they go to "Recently Deleted" for 30 days. Returns false if the
 * person cancelled.
 */
export async function deleteItems(ids: string[]): Promise<boolean> {
  try {
    await Asset.delete(ids.map((id) => new Asset(id)));
    return true;
  } catch {
    return false;
  }
}
