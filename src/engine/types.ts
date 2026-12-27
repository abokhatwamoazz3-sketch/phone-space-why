/** One photo or video, as the scan sees it. No pixels, only facts about the file. */
export interface MediaItem {
  id: string;
  filename: string;
  kind: 'photo' | 'video';
  width: number;
  height: number;
  /** Seconds; 0 for photos. */
  durationSec: number;
  /** Milliseconds since 1970, or 0 when the phone did not record it. */
  createdMs: number;
  /** iPhone marks these; on Android we go by the file name. */
  isScreenshot: boolean;
  isScreenRecording: boolean;
  isFavorite: boolean;
}

export type GroupId = 'big-videos' | 'look-alike' | 'old-screenshots' | 'chat-media' | 'screen-recordings';

export interface Group {
  id: GroupId;
  title: string;
  /** One plain sentence: what this is and why it is usually safe to clear. */
  why: string;
  items: MediaItem[];
  /** Items the app suggests deleting. The person still picks; nothing is selected for them. */
  suggestedIds: string[];
  /** Estimated bytes of the suggested items. */
  bytes: number;
}

export interface Report {
  scannedPhotos: number;
  scannedVideos: number;
  /** Estimated bytes of all scanned photos and videos. */
  totalBytes: number;
  /** Estimated bytes of everything suggested, each item counted once. */
  freeableBytes: number;
  /** Biggest first; empty groups left out. */
  groups: Group[];
}
