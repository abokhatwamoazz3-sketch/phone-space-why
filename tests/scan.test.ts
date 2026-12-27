import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateBytes, formatBytes } from '../src/engine/estimate.ts';
import { copyStem, lookAlikeGroups, looksLikeChatMedia, looksLikeScreenRecording, looksLikeScreenshot, scan, type MediaItem } from '../src/engine/scan.ts';
import { demoLibrary } from '../src/library/demo.ts';

const NOW = Date.UTC(2026, 11, 27);
const DAY = 86_400_000;
const MB = 1024 * 1024;
let n = 0;
function item(p: Partial<MediaItem> & Pick<MediaItem, 'kind'>): MediaItem {
  return {
    id: `i${n++}`,
    filename: p.kind === 'video' ? 'IMG_0001.MOV' : 'IMG_0001.HEIC',
    width: 3024,
    height: 4032,
    durationSec: 0,
    createdMs: NOW - DAY,
    isScreenshot: false,
    isScreenRecording: false,
    isFavorite: false,
    ...p,
  };
}

test('size estimates are in the right range for phone files', () => {
  const photo = estimateBytes(item({ kind: 'photo' })); // 12 MP HEIC: real files are about 1.5 to 4 MB
  assert.ok(photo > 1.5 * MB && photo < 4 * MB, formatBytes(photo));
  const jpg = estimateBytes(item({ kind: 'photo', filename: 'IMG_1.jpg' })); // 12 MP JPEG: about 3 to 6 MB
  assert.ok(jpg > 3 * MB && jpg < 6 * MB, formatBytes(jpg));
  const video4k = estimateBytes(item({ kind: 'video', width: 2160, height: 3840, durationSec: 60 })); // 4K minute: about 170 to 400 MB
  assert.ok(video4k > 170 * MB && video4k < 400 * MB, formatBytes(video4k));
  const video1080 = estimateBytes(item({ kind: 'video', width: 1080, height: 1920, durationSec: 60 })); // 1080p minute: about 60 to 130 MB
  assert.ok(video1080 > 60 * MB && video1080 < 130 * MB, formatBytes(video1080));
  assert.ok(estimateBytes(item({ kind: 'photo', width: 10, height: 10 })) >= 40 * 1024);
});

test('sizes are shown rounded', () => {
  assert.equal(formatBytes(1.24 * 1024 * MB), '1.2 GB');
  assert.equal(formatBytes(12.6 * 1024 * MB), '13 GB');
  assert.equal(formatBytes(347 * MB), '350 MB');
  assert.equal(formatBytes(4.4 * MB), '4 MB');
  assert.equal(formatBytes(300 * 1024), '300 KB');
});

test('recognises screenshots, screen recordings and chat media by name too', () => {
  assert.ok(looksLikeScreenshot(item({ kind: 'photo', filename: 'Screenshot_20261201-101112_Chrome.jpg' })));
  assert.ok(looksLikeScreenshot(item({ kind: 'photo', isScreenshot: true })));
  assert.ok(!looksLikeScreenshot(item({ kind: 'photo' })));
  assert.ok(looksLikeScreenRecording(item({ kind: 'video', filename: 'RPReplay_Final1700000000.MP4' })));
  assert.ok(looksLikeScreenRecording(item({ kind: 'video', filename: 'Screen_Recording_20261201.mp4' })));
  assert.ok(looksLikeChatMedia(item({ kind: 'photo', filename: 'IMG-20261201-WA0012.jpg' })));
  assert.ok(looksLikeChatMedia(item({ kind: 'video', filename: 'VID-20261201-WA0003.mp4' })));
  assert.ok(looksLikeChatMedia(item({ kind: 'photo', filename: 'photo_2026-12-01_10-11-12.jpg' })));
  assert.ok(!looksLikeChatMedia(item({ kind: 'photo', filename: 'IMG_20261201_101112.jpg' })));
});

test('copy names share a stem, different photos do not', () => {
  assert.equal(copyStem('IMG_1234 (1).jpg'), 'img_1234');
  assert.equal(copyStem('IMG_1234 copy.jpg'), 'img_1234');
  assert.equal(copyStem('IMG_1234-copy 2.jpg'), 'img_1234');
  assert.notEqual(copyStem('photo-1.jpg'), copyStem('photo-2.jpg'));
});

test('look-alikes: a quick burst is one set, the first is kept, favourites are never suggested', () => {
  const t = NOW - 5 * DAY;
  const burst = [0, 400, 900].map((d, i) => item({ kind: 'photo', filename: `IMG_${i}.HEIC`, createdMs: t + d }));
  const fav = item({ kind: 'photo', filename: 'IMG_9.HEIC', createdMs: t + 1300, isFavorite: true });
  const later = item({ kind: 'photo', filename: 'IMG_10.HEIC', createdMs: t + 9000 });
  const other = item({ kind: 'photo', filename: 'IMG_11.HEIC', width: 4032, height: 3024, createdMs: t + 500 });
  const sets = lookAlikeGroups([...burst, fav, later, other], 2000);
  assert.equal(sets.length, 1);
  assert.deepEqual(sets[0].map((p) => p.id), [...burst, fav].map((p) => p.id));
  const r = scan([...burst, fav, later, other], { nowMs: NOW });
  const g = r.groups.find((x) => x.id === 'look-alike')!;
  assert.deepEqual(g.suggestedIds, [burst[1].id, burst[2].id]);
});

test('look-alikes: the same photo saved twice under a copy name', () => {
  const a = item({ kind: 'photo', filename: 'IMG_5000.jpg', createdMs: NOW - 9 * DAY });
  const b = item({ kind: 'photo', filename: 'IMG_5000 (1).jpg', createdMs: NOW - 2 * DAY });
  const sets = lookAlikeGroups([a, b], 2000);
  assert.deepEqual(sets.map((s) => s.map((p) => p.id)), [[a.id, b.id]]);
});

test('screenshots taken a moment apart are not look-alikes', () => {
  const s = [0, 500].map((d) => item({ kind: 'photo', filename: `Screenshot_${d}.png`, isScreenshot: true, createdMs: NOW - DAY + d }));
  assert.equal(lookAlikeGroups(s, 2000).length, 0);
});

test('old screenshots: only those older than a month are suggested', () => {
  const old = item({ kind: 'photo', isScreenshot: true, filename: 'a.png', createdMs: NOW - 40 * DAY });
  const recent = item({ kind: 'photo', isScreenshot: true, filename: 'b.png', createdMs: NOW - 10 * DAY });
  const r = scan([old, recent], { nowMs: NOW });
  assert.deepEqual(r.groups.find((g) => g.id === 'old-screenshots')?.suggestedIds, [old.id]);
});

test('big videos are listed biggest first, and none are suggested for deletion', () => {
  const long = item({ kind: 'video', width: 1080, height: 1920, durationSec: 600 });
  const k4 = item({ kind: 'video', width: 2160, height: 3840, durationSec: 120 });
  const short = item({ kind: 'video', width: 1080, height: 1920, durationSec: 20 });
  const r = scan([long, k4, short], { nowMs: NOW });
  const g = r.groups.find((x) => x.id === 'big-videos')!;
  assert.deepEqual(g.items.map((v) => v.id), [long.id, k4.id]);
  assert.deepEqual(g.suggestedIds, []);
  assert.equal(r.freeableBytes, 0);
});

test('an item in two groups is counted once in the total', () => {
  const t = NOW - 50 * DAY;
  const a = item({ kind: 'photo', filename: 'IMG-20261101-WA0001.jpg', width: 1280, height: 960, createdMs: t });
  const b = item({ kind: 'photo', filename: 'IMG-20261101-WA0002.jpg', width: 1280, height: 960, createdMs: t + 300 });
  const r = scan([a, b], { nowMs: NOW });
  const chat = r.groups.find((g) => g.id === 'chat-media')!;
  const look = r.groups.find((g) => g.id === 'look-alike')!;
  assert.equal(chat.suggestedIds.length, 2);
  assert.deepEqual(look.suggestedIds, [b.id]);
  assert.equal(r.freeableBytes, estimateBytes(a) + estimateBytes(b));
});

test('groups come biggest first and empty ones are left out', () => {
  const r = scan(demoLibrary(NOW), { nowMs: NOW });
  for (let i = 1; i < r.groups.length; i++) assert.ok(r.groups[i - 1].bytes >= r.groups[i].bytes);
  assert.ok(r.groups.every((g) => g.items.length > 0));
  assert.equal(r.groups.length, 5);
  assert.ok(r.freeableBytes > 0 && r.freeableBytes < r.totalBytes);
});

test('an empty library gives an empty report', () => {
  const r = scan([], { nowMs: NOW });
  assert.deepEqual(r, { scannedPhotos: 0, scannedVideos: 0, totalBytes: 0, freeableBytes: 0, groups: [] });
});

test('a big library scans quickly', () => {
  const many: MediaItem[] = [];
  for (let i = 0; i < 50000; i++) many.push(item({ kind: i % 10 ? 'photo' : 'video', filename: `IMG_${i}.HEIC`, durationSec: 30, createdMs: NOW - i * 60000 }));
  const t = Date.now();
  scan(many, { nowMs: NOW });
  assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`);
});

test('the engine never touches the phone, the network or storage', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../src/engine/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/from ['"](expo|react-native)|fetch\(|delete\(/.test(src), `${f} must stay pure`);
  }
});
